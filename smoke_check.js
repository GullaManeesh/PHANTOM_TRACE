const http = require('http')

function req({ hostname, port, path, method = 'GET', headers = {} }, body) {
  return new Promise((resolve, reject) => {
    const request = http.request({ hostname, port, path, method, headers }, (res) => {
      let data = ''
      res.on('data', (chunk) => {
        data += chunk
      })
      res.on('end', () => {
        resolve({ status: res.statusCode, body: data })
      })
    })

    request.on('error', reject)

    if (body) {
      request.write(body)
    }

    request.end()
  })
}

async function main() {
  const studentLogin = await req(
    {
      hostname: 'localhost',
      port: 4000,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    JSON.stringify({ email: 'student@edutrack.local', password: 'password123' })
  )

  const adminLogin = await req(
    {
      hostname: 'localhost',
      port: 4000,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    JSON.stringify({ email: 'admin@edutrack.local', password: 'admin12345' })
  )

  const studentToken = JSON.parse(studentLogin.body).token
  const adminToken = JSON.parse(adminLogin.body).token

  const eduChecks = [
    ['/api/admin/students', adminToken],
    ['/api/admin/logs', adminToken],
    ['/api/grades/all', adminToken],
    ['/api/assignments/download', studentToken],
  ]

  for (const [path, token] of eduChecks) {
    const response = await req({
      hostname: 'localhost',
      port: 4000,
      path,
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    })

    console.log(`${path} => ${response.status}`)
  }

  const registerClient = await req(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/register',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    JSON.stringify({
      name: 'Smoke Test',
      email: 'smoke@threatsense.local',
      password: 'password123',
      website_name: 'SmokeSite',
      website_url: 'https://smoke.local',
    })
  )

  let threatToken = null
  let threatApiKey = null
  if (registerClient.status === 201) {
    threatToken = JSON.parse(registerClient.body).token
    threatApiKey = JSON.parse(registerClient.body).api_key
  } else {
    const loginClient = await req(
      {
        hostname: 'localhost',
        port: 5000,
        path: '/api/auth/login',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
      JSON.stringify({ email: 'smoke@threatsense.local', password: 'password123' })
    )
    const loginData = JSON.parse(loginClient.body)
    threatToken = loginData.token
    threatApiKey = loginData.client?.api_key
  }

  const chatResponse = await req(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/chat',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${threatToken}`,
      },
    },
    JSON.stringify({ message: 'summarize current threats briefly' })
  )
  console.log(`/api/chat => ${chatResponse.status}`)

  const ingestResponse = await req(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/ingest-log',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': threatApiKey,
      },
    },
    JSON.stringify({
      log_type: 'auth',
      source: 'smoke-script',
      payload: {
        event: 'login',
        status: 'failed',
        user_id: 'smoke@threatsense.local',
        source_ip: '45.142.212.100',
      },
    })
  )
  console.log(`/api/ingest-log => ${ingestResponse.status}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
