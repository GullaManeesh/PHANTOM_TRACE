#!/usr/bin/env python3
import argparse
import random
import time
from datetime import datetime

import requests

EDUTRACK_URL = 'http://localhost:4000'
THREATSENSE_URL = 'http://localhost:5000'
THREATSENSE_API_KEY = 'pt_live_paste_your_key_here'

VALID_CREDENTIALS = [
  {'email': 'student@edutrack.local', 'password': 'password123'},
]

ATTACKER_IPS = [
  '185.220.101.45',
  '45.142.212.100',
  '194.165.16.15',
  '103.21.244.0',
  '198.96.155.3',
]

LEGIT_IPS = ['10.0.0.23', '10.0.0.41', '192.168.1.44', '172.16.10.18']


def log(msg: str):
  print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")


def call_edutrack(method: str, path: str, token: str = None, data: dict = None):
  headers = {'Content-Type': 'application/json'}
  if token:
    headers['Authorization'] = f'Bearer {token}'
  url = f'{EDUTRACK_URL}{path}'
  try:
    if method == 'GET':
      return requests.get(url, headers=headers, timeout=6)
    if method == 'POST':
      return requests.post(url, json=data or {}, headers=headers, timeout=6)
    if method == 'PUT':
      return requests.put(url, json=data or {}, headers=headers, timeout=6)
  except Exception as err:
    log(f'⚠️ EduTrack call failed ({path}): {err}')
  return None


def send_direct_log(log_type: str, payload: dict):
  try:
    requests.post(
      f'{THREATSENSE_URL}/api/ingest-log',
      json={'log_type': log_type, 'source': 'EduTrack', 'payload': payload},
      headers={'x-api-key': THREATSENSE_API_KEY, 'Content-Type': 'application/json'},
      timeout=6,
    )
  except Exception as err:
    log(f'⚠️ ThreatSense ingest failed: {err}')


def get_auth_token(email: str, password: str):
  response = call_edutrack('POST', '/api/auth/login', data={'email': email, 'password': password})
  if response is not None and response.status_code == 200:
    return response.json().get('token')
  return None


def scenario_brute_force():
  log('🔴 Brute force login')
  passwords = [f'guess_{i}' for i in range(1, 26)]
  for pwd in passwords:
    call_edutrack('POST', '/api/auth/login', data={'email': VALID_CREDENTIALS[0]['email'], 'password': pwd})
    send_direct_log('auth', {
      'event': 'login',
      'status': 'failed',
      'source_ip': ATTACKER_IPS[0],
      'user_id': VALID_CREDENTIALS[0]['email'],
      'warning': 'Repeated failed login pattern from same source',
    })
    time.sleep(0.15)


def scenario_credential_stuffing():
  log('🔴 Credential stuffing')
  for idx in range(15):
    email = f'user{idx}@mail.test'
    call_edutrack('POST', '/api/auth/login', data={'email': email, 'password': f'LeakedPass{idx}!'} )
    send_direct_log('auth', {
      'event': 'login',
      'status': 'failed',
      'source_ip': ATTACKER_IPS[1],
      'user_id': email,
      'risk': 'Likely leaked credential replay',
    })
    time.sleep(0.2)


def scenario_account_takeover():
  log('🔴 Account takeover chain')
  email = VALID_CREDENTIALS[0]['email']

  for idx in range(8):
    call_edutrack('POST', '/api/auth/login', data={'email': email, 'password': f'bad_{idx}'})
    send_direct_log('auth', {
      'event': 'login',
      'status': 'failed',
      'source_ip': ATTACKER_IPS[2],
      'user_id': email,
    })

  token = get_auth_token(email, VALID_CREDENTIALS[0]['password'])
  if token:
    send_direct_log('auth', {
      'event': 'login',
      'status': 'success',
      'source_ip': ATTACKER_IPS[2],
      'user_id': email,
      'warning': 'Successful login after high failure volume',
    })
    for _ in range(4):
      call_edutrack('GET', '/api/grades', token=token)
      call_edutrack('GET', '/api/admin/overview', token=token)


def scenario_data_exfiltration():
  log('🔴 Data exfiltration')
  token = get_auth_token(VALID_CREDENTIALS[0]['email'], VALID_CREDENTIALS[0]['password'])
  if not token:
    log('⚠️ Could not login for exfiltration scenario')
    return

  for index in range(12):
    call_edutrack('GET', '/api/grades', token=token)
    send_direct_log('behavioral', {
      'event': 'material_downloaded',
      'status': 'success',
      'user_id': VALID_CREDENTIALS[0]['email'],
      'source_ip': random.choice(LEGIT_IPS),
      'bytes_downloaded': random.randint(80, 220) * 1024 * 1024,
      'baseline_bytes': 2 * 1024 * 1024,
      'warning': f'Large transfer burst {index + 1}/12',
    })
    time.sleep(0.15)


def scenario_privilege_escalation_and_offhours():
  log('🔴 Privilege escalation + off-hours access')
  token = get_auth_token(VALID_CREDENTIALS[0]['email'], VALID_CREDENTIALS[0]['password'])
  if not token:
    return

  call_edutrack('GET', '/api/admin/overview', token=token)
  send_direct_log('behavioral', {
    'event': 'privilege_escalation_attempt',
    'status': 'blocked',
    'source_ip': ATTACKER_IPS[3],
    'user_id': VALID_CREDENTIALS[0]['email'],
    'access_hour': 2,
    'risk': 'Off-hours unauthorized admin access attempt',
  })


def scenario_network_and_dns_recon():
  log('🔴 Port scan + DNS tunneling')
  send_direct_log('network', {
    'event': 'port_scan',
    'source_ip': ATTACKER_IPS[0],
    'destination_ports': list(range(20, 55)),
    'warning': 'Sequential internal port probing',
  })

  for _ in range(6):
    random_label = ''.join(random.choices('abcdefghijklmnopqrstuvwxyz0123456789', k=36))
    send_direct_log('dns', {
      'event': 'dns_tunneling',
      'source_ip': ATTACKER_IPS[4],
      'query': f'{random_label}.data-leak.example',
      'risk': 'Long encoded DNS label suggests data smuggling',
    })


def scenario_malware_execution():
  log('🔴 Malware-like process execution')
  send_direct_log('process', {
    'event': 'process_start',
    'source_ip': ATTACKER_IPS[2],
    'user_id': 'svc-backup',
    'process_name': 'powershell -enc JABjAG0AZAAgAC0AbgBvAHAA',
    'command': 'powershell -enc JABjAG0AZAAgAC0AbgBvAHAA',
    'warning': 'Encoded PowerShell payload execution',
  })


SCENARIOS = {
  'brute_force': scenario_brute_force,
  'credential_stuffing': scenario_credential_stuffing,
  'account_takeover': scenario_account_takeover,
  'data_exfiltration': scenario_data_exfiltration,
  'privilege_escalation': scenario_privilege_escalation_and_offhours,
  'network_dns': scenario_network_and_dns_recon,
  'malware': scenario_malware_execution,
}


def run_all(delay_seconds: float):
  for name, fn in SCENARIOS.items():
    log(f'▶ Running scenario: {name}')
    fn()
    time.sleep(delay_seconds)
  log('✅ Completed all attack scenarios')


def main():
  parser = argparse.ArgumentParser(description='PhantomTrace realistic attack simulator')
  parser.add_argument('--scenario', choices=list(SCENARIOS.keys()))
  parser.add_argument('--delay', type=float, default=1.0)
  parser.add_argument('--loop', action='store_true')
  args = parser.parse_args()

  if args.scenario:
    SCENARIOS[args.scenario]()
    return

  if args.loop:
    while True:
      run_all(args.delay)
      time.sleep(args.delay)
  else:
    run_all(args.delay)


if __name__ == '__main__':
  main()
