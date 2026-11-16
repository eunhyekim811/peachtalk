import unittest
import json
import tempfile
from pathlib import Path
from unittest.mock import patch
from migration_compatibility import classify
from rolling_services import require_compatibility, fail_closed


class MigrationPolicyTests(unittest.TestCase):
    def test_nullable_additions(self):
        for datatype in ('TIMESTAMPTZ','TEXT','BOOLEAN','BIGINT','INTEGER','DATE','VARCHAR(128)'):
            with self.subTest(datatype=datatype):
                self.assertEqual(classify('-- reviewed\nALTER TABLE public.characters ADD COLUMN optional_field '+datatype+';')[:2], ('characters','optional_field'))

    def test_unsafe_or_unrecognised_sql_requires_review(self):
        for sql in (
            'ALTER TABLE characters DROP COLUMN name;',
            'ALTER TABLE characters RENAME COLUMN name TO label;',
            'ALTER TABLE characters ADD COLUMN field TEXT NOT NULL;',
            "ALTER TABLE characters ADD COLUMN field TEXT DEFAULT 'value';",
            'ALTER TABLE characters ADD COLUMN field TEXT UNIQUE;',
            'ALTER TABLE characters ADD COLUMN field TEXT; DELETE FROM characters;',
            'ALTER TABLE characters ADD COLUMN field TEXT; /* extra */',
            'ALTER TABLE ai.characters ADD COLUMN field TEXT;',
            'ALTER TABLE characters ADD COLUMN field TEXT GENERATED ALWAYS AS (name) STORED;',
            'CREATE TABLE new_table(id BIGINT);',
            'UPDATE characters SET name=\'x\';',
        ):
            with self.subTest(sql=sql), self.assertRaises(ValueError): classify(sql)

    def test_unchanged_schema_needs_no_approval(self):
        self.assertEqual(require_compatibility(Path('/unused'), {}, [], '0005', [], ['0005']), 'UNCHANGED_SCHEMA')

    def test_no_automatic_context_preserves_manual_gate(self):
        with tempfile.TemporaryDirectory() as directory, self.assertRaisesRegex(ValueError, 'MIGRATION_COMPATIBILITY_REQUIRED'):
            require_compatibility(Path(directory), {'source_sha':'a'*40}, [], '0005', ['23'], ['0005'])

    def test_failed_rehearsal_never_writes_approval(self):
        manifest={'source_sha':'a'*40,'images':{'backend':'new'}}
        context={'old_images':{'backend':'old'},'db_image':'db','redis_image':'redis'}
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            for result in ('FAILED','BLOCKED_ROLLBACK_CAPABILITY'):
                with patch('migration_compatibility.rehearse', return_value={'result':result}), self.assertRaises(ValueError):
                    require_compatibility(root,manifest,[],'0005',['23'],['0005'],context)
            self.assertFalse((root/'approvals').exists())

    def test_changed_production_history_never_writes_approval(self):
        manifest={'source_sha':'a'*40,'images':{'backend':'new'}}
        context={'old_images':{'backend':'old'},'db_image':'db','redis_image':'redis'}
        proof=dict(result='PASSED',images=manifest['images'],old_images=context['old_images'],old_and_new_requests_passed=True,rollback_passed=True,candidate_visibility_preserved=True,candidate_batch_visibility_preserved=True)
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            with patch('migration_compatibility.rehearse', return_value=proof), patch('rolling_services.b.history',return_value=['changed']), self.assertRaisesRegex(ValueError,'history changed'):
                require_compatibility(root,manifest,[],'0005',['23'],['0005'],context)
            self.assertFalse((root/'approvals').exists())

    def test_fail_closed_never_starts_legacy_and_blocks_nginx(self):
        with patch('rolling_services.replace_include') as replace, patch('rolling_services.b.run'), patch('rolling_services.b.docker') as docker:
            fail_closed(Path('/test/upstream'),{'nginx':['nginx']},['old-api','new-api','batch','old-api'])
            self.assertIn(b'down;',replace.call_args.args[1])
            self.assertEqual([c.args for c in docker.call_args_list],[('stop','--time','120','old-api'),('stop','--time','120','new-api'),('stop','--time','120','batch')])

    def test_failed_nginx_reload_still_stops_every_api_and_batch(self):
        with patch('rolling_services.replace_include'), patch('rolling_services.b.run',side_effect=RuntimeError('reload failed')), patch('rolling_services.b.docker') as docker, self.assertRaises(RuntimeError):
            fail_closed(Path('/test/upstream'),{'nginx':['nginx']},['old-api','new-api','batch'])
        self.assertEqual(docker.call_count,3)

    def test_unknown_visibility_candidate_cannot_use_manual_approval(self):
        manifest={'source_sha':'a'*40,'images':{'backend':'new'}}
        proof=dict(images=manifest['images'],flyway_before=[],alembic_before='0005',target_alembic=['0005'],old_and_new_requests_passed=True,rollback_passed=True,evidence='manual')
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory)/'approvals';p.mkdir();(p/(manifest['source_sha']+'.json')).write_text(json.dumps(proof))
            with self.assertRaisesRegex(ValueError,'Candidate must preserve'):
                require_compatibility(Path(directory),manifest,[],'0005',['23'],['0005'],{'old_images':{}},manifest['source_sha'])

    def test_initial_release_requires_exact_bootstrap_source(self):
        manifest={'source_sha':'a'*40,'images':{'backend':'new'}}
        proof=dict(images=manifest['images'],flyway_before=[],alembic_before='0005',target_alembic=['0005'],old_and_new_requests_passed=True,rollback_passed=True,evidence='manual',candidate_visibility_preserved=True,candidate_batch_visibility_preserved=True,rollback_capability_preserved=False)
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory)/'approvals';p.mkdir();(p/(manifest['source_sha']+'.json')).write_text(json.dumps(proof))
            with self.assertRaisesRegex(ValueError,'ROLLBACK_CAPABILITY_REQUIRED'):
                require_compatibility(Path(directory),manifest,[],'0005',['23'],['0005'],{'old_images':{}},'b'*40)
            self.assertEqual(require_compatibility(Path(directory),manifest,[],'0005',['23'],['0005'],{'old_images':{}},'a'*40),'APPROVED_VISIBILITY_BOOTSTRAP_FAIL_CLOSED')


if __name__ == '__main__': unittest.main()
