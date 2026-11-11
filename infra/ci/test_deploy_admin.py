import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import deploy_admin as deploy


class AdminDeploymentTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.dist = self.root / 'dist'
        (self.dist / 'assets').mkdir(parents=True)
        (self.dist / 'index.html').write_text('<script src="/admin/assets/new.js"></script>')
        (self.dist / 'assets/new.js').write_text('new')
        self.web = self.root / 'www'
        self.old = self.web / 'releases/old'
        (self.old / 'assets').mkdir(parents=True)
        (self.old / 'index.html').write_text('old')
        (self.old / 'assets/old.js').write_text('old')
        (self.web / 'admin').symlink_to(self.old, target_is_directory=True)
        self.patch = patch.object(deploy, 'DIST', self.dist)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.sha = 'a' * 40
        self.manifest = {'source_sha': self.sha, 'files': deploy.inventory(self.dist)}

    def publish(self, head=None, check=None):
        return deploy.publish(self.manifest, self.web, head or (lambda: self.sha), check or (lambda *_: None))

    def test_publish_retains_old_assets(self):
        result = self.publish()
        self.assertEqual(result['result'], 'DEPLOY_PASSED')
        current = (self.web / 'admin').resolve()
        self.assertEqual((current / 'assets/old.js').read_text(), 'old')
        self.assertEqual((current / 'assets/new.js').read_text(), 'new')
        self.assertFalse((self.web / '.admin-pending.json').exists())

    def test_old_build_cannot_replace_latest(self):
        self.assertEqual(self.publish(head=lambda: 'b' * 40)['result'], 'SKIPPED_STALE')
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_dev_advancing_during_copy_skips_switch(self):
        heads = iter([self.sha, 'b' * 40])
        self.assertEqual(self.publish(head=lambda: next(heads))['result'], 'SKIPPED_STALE')
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_health_failure_restores_previous(self):
        def fail(*_):
            raise ValueError('HTTP hash mismatch')
        with self.assertRaises(ValueError):
            self.publish(check=fail)
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_tampered_build_never_publishes(self):
        (self.dist / 'assets/new.js').write_text('changed')
        with self.assertRaises(ValueError):
            self.publish()
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_missing_asset_never_publishes(self):
        (self.dist / 'index.html').write_text('<script src="/admin/assets/missing.js"></script>')
        self.manifest['files'] = deploy.inventory(self.dist)
        with self.assertRaises(ValueError):
            self.publish()

    def test_secret_file_rejected(self):
        (self.dist / '.env').write_text('not a real secret')
        with self.assertRaises(ValueError):
            deploy.inventory(self.dist)

    def test_symlink_rejected(self):
        (self.dist / 'assets/link.js').symlink_to(self.old / 'assets/old.js')
        with self.assertRaises(ValueError):
            deploy.inventory(self.dist)

    def test_interrupted_previous_deployment_recovers(self):
        broken = self.web / 'releases/interrupted'
        broken.mkdir()
        deploy.replace_link(self.web / 'admin', broken)
        (self.web / '.admin-pending.json').write_text(json.dumps({'previous': str(self.old)}))
        result = self.publish()
        self.assertEqual(result['previous'], str(self.old))

    def test_immutable_asset_collision_rejected(self):
        (self.old / 'assets/new.js').write_text('different old bytes')
        with self.assertRaises(ValueError):
            self.publish()
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_deploy_without_manual_authorization_never_reads_manifest(self):
        with patch.dict('os.environ', {}, clear=True), patch.object(deploy, 'git') as git:
            with self.assertRaisesRegex(ValueError, 'Manual deployment'):
                deploy.deploy()
            git.assert_not_called()
        self.assertEqual((self.web / 'admin').resolve(), self.old)

    def test_deploy_from_other_job_rejected(self):
        with patch.dict('os.environ', {'ADMIN_DEPLOY_AUTHORIZATION': 'manual-api-verified',
                                       'JOB_NAME': 'other-ci'}, clear=True):
            with self.assertRaisesRegex(ValueError, 'Job is not allowed'):
                deploy.deploy()
        self.assertEqual((self.web / 'admin').resolve(), self.old)


if __name__ == '__main__':
    unittest.main()
