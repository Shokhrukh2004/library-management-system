import http from 'k6/http';
import { check } from 'k6';

export const options = {
    vus: 10,
    duration: '30s',
};

const TARGET = __ENV.TARGET || 'http://localhost:8081/api/books';

export default function () {
    const res = http.get(TARGET);
    check(res, { 'status is 200': (r) => r.status === 200 })
}