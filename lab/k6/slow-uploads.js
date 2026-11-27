import http from 'k6/http';
import { check } from 'k6';

const UPLOAD_TARGET = __ENV.UPLOAD_TARGET;
const READ_TARGET = __ENV.READ_TARGET;


const body = JSON.stringify({
  title: '',
  author: 'x'.repeat(100 * 1024),
  isbn: '123-test',
  totalCopies: 1,
});

export const options = {
  scenarios: {
    slow_uploaders: {
      executor: 'constant-vus',
      vus: 250,
      duration: '40s',
      exec: 'upload',
    },
    normal_readers: {
      executor: 'constant-vus',
      vus: 10,
      duration: '30s',
      startTime: '10s',
      exec: 'read',
    },
  },
  thresholds: {
    'http_req_duration{scenario:normal_readers}': ['p(95)<100000'],
    'http_req_duration{scenario:slow_uploaders}': ['p(95)<100000'],
  },
};

export function upload() {
  http.post(UPLOAD_TARGET, body, { headers: { 'Content-Type': 'application/json' } });
}

export function read() {
  const res = http.get(READ_TARGET);
  check(res, { 'read is 200': (r) => r.status === 200 });
}