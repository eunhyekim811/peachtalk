"""Fail-closed compatibility rehearsal for additive nullable PostgreSQL columns.

No production rows, secrets, host ports or outbound network enter the fixture.
Other DDL and Alembic changes still require explicit reviewed evidence.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import uuid
import zipfile

import deploy_backend as b

POLICY = 'nullable-column-rehearsal-v1'


def classify(sql):
    # Deliberately narrow grammar. Reject comments with block syntax, defaults,
    # constraints, functions, identifiers requiring quoting and extra statements.
    cleaned = re.sub(r'--[^\r\n]*', '', sql).strip()
    statement = r'ALTER\s+TABLE\s+(?:public\.)?([a-z_][a-z0-9_]*)\s+ADD\s+COLUMN\s+([a-z_][a-z0-9_]*)\s+(TIMESTAMPTZ|TIMESTAMP|TEXT|BOOLEAN|BIGINT|INTEGER|DATE|VARCHAR\([1-9][0-9]{0,3}\));'
    match = re.fullmatch(statement, cleaned, re.I)
    if not match:
        raise ValueError('MANUAL_MIGRATION_REVIEW_REQUIRED: only a single nullable column without a default is eligible')
    return tuple(part.lower() for part in match.groups())


def candidate_sql(image, versions):
    container = b.docker('create', '--network', 'none', '--entrypoint', '/bin/true', image).strip()
    try:
        with tempfile.TemporaryDirectory() as directory:
            jar = Path(directory) / 'app.jar'
            b.docker('cp', container + ':/app/app.jar', str(jar))
            rows = b.migrations(jar)
            with zipfile.ZipFile(jar) as archive:
                return [(row, archive.read('BOOT-INF/classes/db/migration/' + row['script']).decode('utf-8-sig'))
                        for row in rows if row['version'] in versions]
    finally:
        b.docker('rm', container)


def rehearse(root, manifest, before, ai_before, pending, heads, old_images, db_image, redis_image):
    if heads != sorted(ai_before.splitlines()):
        raise ValueError('MANUAL_MIGRATION_REVIEW_REQUIRED: AI schema changes are not automatically approved')
    sqls = candidate_sql(manifest['images']['backend'], pending)
    if len(sqls) != len(pending):
        raise ValueError('Pending migration SQL missing')
    changes = [classify(sql) for _, sql in sqls]
    root = Path(root)
    directory = Path(tempfile.mkdtemp(prefix='compat-', dir=root))
    directory.chmod(0o700)
    tag = 'ptcompat-' + uuid.uuid4().hex[:12]
    containers = []
    report = {'policy': POLICY, 'source_sha': manifest['source_sha'], 'images': manifest['images'],
              'old_images': old_images, 'flyway_before': before, 'alembic_before': ai_before,
              'target_alembic': heads, 'changes': changes, 'checks': [],
              'scope': 'Production public schema and Flyway history; synthetic users/characters; fake external adapters. No production user rows.'}
    def record(name):
        report['checks'].append(name)
        print(name, flush=True, file=sys.stderr)
    def sql(query):
        return b.docker('exec', db, 'psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'peachtalk_admin', '-d', 'peachtalk', '-c', query).strip()
    def wait(check, seconds=180):
        end = time.monotonic() + seconds
        while time.monotonic() < end:
            if check(): return
            time.sleep(2)
        raise RuntimeError('Isolated readiness timed out')
    def run(name, image, *args):
        ident = tag + '-' + name
        b.docker('run', '-d', '--name', ident, '--label', 'io.peachtalk.compat=' + tag,
                 '--network', tag, '--memory', '1400m', '--cpus', '1', *args, image)
        containers.append(ident)
        return ident
    def address(container):
        return 'http://' + b.inspect(container)['NetworkSettings']['Networks'][tag]['IPAddress'] + ':8080/api'
    def request(container, path, body=None, token=None, expected=(200,), method=None):
        headers = {'Content-Type': 'application/json'}
        if token: headers['Authorization'] = 'Bearer ' + token
        if isinstance(body, bytes): headers['Content-Type'] = 'multipart/form-data; boundary=compatboundary'
        data = body if isinstance(body, bytes) else json.dumps(body).encode() if body is not None else None
        try:
            with urllib.request.urlopen(urllib.request.Request(address(container) + path, data=data, headers=headers, method=method), timeout=20) as response:
                status, raw = response.status, response.read()
        except urllib.error.HTTPError as error:
            status, raw = error.code, error.read()
        payload = json.loads(raw) if raw else {}
        if status not in expected:
            raise RuntimeError(f'Isolated request {path} returned {status}: {payload.get("code", "")}')
        return payload
    login = {'email': 'compat@example.invalid', 'password': 'CompatOnly1234!'}
    def token(container):
        return request(container, '/auth/login', login)['tokens']['accessToken']
    def probe(container, char_id):
        auth = token(container)
        request(container, '/characters', token=auth)
        request(container, f'/characters/{char_id}', token=auth)
        request(container, f'/chats/{char_id}', {}, auth, (200,201))
        request(container, f'/chats/{char_id}/messages', {'text': 'Compatibility rehearsal', 'clientMessageId': str(uuid.uuid4())}, auth, (200,201))
    network_created = False
    try:
        b.docker('network', 'create', '--internal', '--label', 'io.peachtalk.compat=' + tag, tag)
        network_created = True
        password = secrets.token_hex(24)
        db = run('db', db_image, '--network-alias', 'db', '--tmpfs', '/var/lib/postgresql/data',
                 '-e', 'POSTGRES_USER=peachtalk_admin', '-e', 'POSTGRES_DB=peachtalk', '-e', 'POSTGRES_PASSWORD=' + password)
        def db_ready():
            try: return 'accepting connections' in b.docker('exec', db, 'pg_isready', '-U', 'peachtalk_admin', '-d', 'peachtalk')
            except RuntimeError: return False
        wait(db_ready, 60)
        redis = run('redis', redis_image, '--network-alias', 'redis')
        sql('DROP SCHEMA public CASCADE')  # Only the newly-created disposable DB.
        # Copy schema and migration metadata only, never production business rows.
        for args in [('--schema-only', '--schema=public'), ('--data-only', '--table=public.flyway_schema_history')]:
            dump = b.docker('exec', '-e', 'PGOPTIONS=-c default_transaction_read_only=on -c lock_timeout=5000 -c statement_timeout=30000',
                            b.DB, 'pg_dump', '-U', 'peachtalk_admin', '-d', 'peachtalk', '--no-owner', '--no-acl', *args)
            result = subprocess.run(['sudo','-n','docker','exec','-i',db,'psql','-X','-v','ON_ERROR_STOP=1','-U','peachtalk_admin','-d','peachtalk'],
                                    input=dump.encode(), stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            if result.returncode:
                (directory/'restore-error.log').write_bytes(result.stderr)
                raise RuntimeError('Isolated schema restore failed: ' + result.stderr.decode()[-800:])
        record('production_schema_and_history_restored_without_user_data')
        # Catalog seed only; the rest of the fixture is created through real APIs.
        sql("INSERT INTO plans(code,name,monthly_price) VALUES ('FREE','Free',0),('PRO','Pro',4900),('MAX','Max',9900); INSERT INTO plan_limits(plan_code,limit_type,limit_value) VALUES ('FREE','CHAT_DAILY',1000),('PRO','CHAT_DAILY',1000),('MAX','CHAT_DAILY',1000)")
        private = subprocess.check_output(['openssl','genpkey','-algorithm','RSA','-pkeyopt','rsa_keygen_bits:2048'], stderr=subprocess.DEVNULL).decode()
        public = subprocess.run(['openssl','pkey','-pubout'], input=private.encode(), stdout=subprocess.PIPE, stderr=subprocess.PIPE,check=True).stdout.decode()
        env = dict(SPRING_PROFILES_ACTIVE='local', SPRING_CONFIG_IMPORT='optional:file:/not-present',
                   DB_HOST='db', DB_NAME='peachtalk', DB_USERNAME='peachtalk_admin', DB_PASSWORD=password,
                   REDIS_HOST='redis', JWT_PRIVATE_KEY=private, JWT_PUBLIC_KEY=public, JAVA_TOOL_OPTIONS='-Xmx512m',
                   AI_CLIENT='fake', AI_GUARDRAIL_CLIENT='fake', AI_TTS_CLIENT='fake', STORAGE_TYPE='fake',
                   PAYMENT_GATEWAY='fake', MAIL_CLIENT='fake', RENEWAL_ENABLED='false',
                   FIRST_PAYMENT_RECOVERY_ENABLED='false', REFUND_RECOVERY_ENABLED='false', SPRING_JPA_SHOW_SQL='false')
        envfile = directory / 'env.json'
        envfile.write_text(json.dumps(env))
        envfile.chmod(0o600)
        def api(name, image):
            args = []
            for key, value in env.items(): args.extend(['-e', key + '=' + value])
            container = run(name, image, *args)
            wait(lambda: b.healthy(address(container) + '/health'))
            return container
        old = api('old', old_images['backend'])
        body = dict(login, nickname='compat', birthday='2000-01-01', agreements=[dict(termsType=t, version='compat', agreed=True) for t in ('TERMS_OF_SERVICE','PRIVACY_POLICY')])
        multipart = ('--compatboundary\r\nContent-Disposition: form-data; name="request"\r\nContent-Type: application/json\r\n\r\n' + json.dumps(body) + '\r\n--compatboundary--\r\n').encode()
        request(old, '/auth/signup', multipart, expected=(200,201))
        sql("UPDATE members SET role='ADMIN' WHERE email='compat@example.invalid'")
        auth = token(old)
        group = request(old, '/admin/character-groups', {'code':'compat-group','name':'Compatibility fixture','context':'Synthetic rehearsal'}, auth, (200,201))
        char = request(old, '/admin/characters', dict(groupId=group['id'],code='compat-character',name='Fixture',nameEn='Fixture',shortBio='Synthetic',bio='Synthetic',initialMessage='Hello',themeColor='#123456',avatarBgColor='#123456',personaProfile='Synthetic test character'), auth, (200,201))
        char_id = char['id']
        control = request(old, '/admin/characters', dict(groupId=group['id'],code='compat-control',name='Control',nameEn='Control',shortBio='Synthetic',bio='Synthetic',initialMessage='Hello',themeColor='#123456',avatarBgColor='#123456',personaProfile='Synthetic control character'), auth, (200,201))
        control_id = control['id']
        probe(old,char_id)
        record('old_requests_before_migration_passed')
        new = api('new',manifest['images']['backend'])
        history_sql = "SELECT COALESCE(json_agg(row_to_json(h)),'[]') FROM (SELECT version,script,checksum,type,success FROM flyway_schema_history ORDER BY installed_rank) h"
        actual = json.loads(sql(history_sql))
        if [r['version'] for r in actual] != [r['version'] for r in before] + pending:
            raise RuntimeError('Unexpected resulting Flyway history')
        for row,_ in sqls:
            if not any(a['version']==row['version'] and a['checksum']==row['checksum'] and a['success'] for a in actual):
                raise RuntimeError('Applied migration checksum mismatch')
        probe(old,char_id)
        probe(new,char_id)
        record('old_and_new_requests_on_expanded_schema_passed')
        if sql("SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='characters' AND column_name='hidden_at'") == '1':
            auth = token(new)
            request(new,f'/admin/characters/{char_id}/hide',{},auth)
            request(new,f'/characters/{char_id}',token=auth,expected=(404,))
            listing=request(new,'/characters',token=auth)
            if any(row['id']==char_id for row in listing): raise RuntimeError('Hidden character remained visible')
            # Record the semantic limitation rather than claiming old code hides it.
            old_result=request(old,f'/characters/{char_id}',token=token(old),expected=(200,404))
            report['rollback_capability_preserved']='id' not in old_result
            if not report['rollback_capability_preserved']:
                report['rollback_semantics']='Previous API ignores hidden_at. Legacy rollback must be blocked; fail closed instead.'
            report['candidate_visibility_preserved']=True
            record('candidate_hide_and_list_exclusion_passed')
            # Execute the actual send job against a due plan for a hidden fixture.
            sql('CREATE SCHEMA IF NOT EXISTS batch')
            def batch_probe(name, image):
                count=sql('SELECT count(*) FROM messages')
                plan=sql(f"INSERT INTO proactive_plans(conversation_id,send_at) SELECT id,now()-interval '1 minute' FROM conversations WHERE character_id={int(char_id)} RETURNING id").splitlines()[0]
                batch_env=dict(env,PUSH_CLIENT='fake',SPRING_MAIN_KEEP_ALIVE='true',
                    SPRING_APPLICATION_JSON=json.dumps({'peachtalk.proactive.scan-cron':'-', 'peachtalk.proactive.send-cron':'*/2 * * * * *'}))
                args=[]
                for key,value in batch_env.items(): args.extend(['-e',key+'='+value])
                consumer=run(name,image,*args)
                wait(lambda:sql(f'SELECT status FROM proactive_plans WHERE id={int(plan)}')!='PLANNED',120)
                if sql(f'SELECT status FROM proactive_plans WHERE id={int(plan)}')!='CANCELED' or sql('SELECT count(*) FROM messages')!=count:
                    raise RuntimeError('Hidden character generated a proactive message')
                logs=b.docker('logs',consumer)
                if 'isCharacterHidden' not in logs and '숨긴 캐릭터' not in logs:
                    raise RuntimeError('Batch cancellation reason was not hidden character')
                b.docker('stop','--time','30',consumer)
            batch_probe('batch-new',manifest['images']['batch'])
            report['candidate_batch_visibility_preserved']=True
            record('candidate_batch_cancels_hidden_plan_without_message')
            if report['rollback_capability_preserved']:
                batch_probe('batch-old',old_images['batch'])
                record('previous_batch_cancels_hidden_plan_without_message')
        else:
            raise ValueError('Required character visibility schema missing')
        b.docker('stop','--time','30',new)
        b.docker('restart','--time','30',old)
        wait(lambda: b.healthy(address(old)+'/health'))
        probe(old,control_id)
        request(old,f'/characters/{char_id}',token=token(old),expected=(404,) if report['rollback_capability_preserved'] else (200,))
        record('old_restart_and_requests_after_candidate_stop_passed')
        b.docker('start',new)
        wait(lambda: b.healthy(address(new)+'/health'))
        auth=token(new)
        request(new,f'/characters/{char_id}',token=auth,expected=(404,))
        request(new,f'/admin/characters/{char_id}/unhide',{},auth)
        probe(new,char_id)
        record('candidate_restart_preserves_hidden_state_and_unhide_passed')
        report.update(result='PASSED',
                      old_and_new_requests_passed=True,rollback_passed=True)
    except BaseException as error:
        report.update(result='FAILED', error_type=type(error).__name__, message=str(error))
        for container in containers:
            if container.endswith(('-old','-new')):
                (directory/(container+'.log')).write_text(b.docker('logs',container))
        raise
    finally:
        (directory/'evidence.json').write_text(json.dumps(report,indent=2)+'\n')
        cleanup_errors=[]
        for container in reversed(containers):
            try:
                if b.inspect(container)['Config']['Labels'].get('io.peachtalk.compat') != tag: raise ValueError('Fixture identity changed')
                b.docker('rm','-f','-v',container)
            except Exception as error: cleanup_errors.append(str(error))
        if network_created:
            try: b.docker('network','rm',tag)
            except Exception as error: cleanup_errors.append(str(error))
        (directory/'env.json').unlink(missing_ok=True)
        if cleanup_errors: raise RuntimeError('Fixture cleanup failed; inspect '+str(directory))
    report['evidence']=str(directory/'evidence.json')
    report['evidence_sha256']=hashlib.sha256((directory/'evidence.json').read_bytes()).hexdigest()
    return report
