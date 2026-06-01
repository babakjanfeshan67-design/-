import http from 'http';

http.get('http://localhost:3000/api/status', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('STATUS:', res.statusCode, data));
}).on('error', err => console.error('ERROR:', err.message));
