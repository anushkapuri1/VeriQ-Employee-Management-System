import time
import threading
from functools import wraps
from flask import request, jsonify, current_app

_LOCK = threading.Lock()
_BUCKETS = {}


def reset_rate_limiter():
    with _LOCK:
        _BUCKETS.clear()


def rate_limit(max_requests: int = 20, window_seconds: int = 300, scope: str = 'default'):
    """
    Lightweight thread-safe sliding-window rate limiter per client IP and scope.
    In TESTING mode, bypasses limiting unless 'X-Enforce-Rate-Limit: 1' header is passed.
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if current_app.config.get('TESTING') and request.headers.get('X-Enforce-Rate-Limit') != '1':
                return fn(*args, **kwargs)

            client_ip = (request.headers.get('X-Forwarded-For') or request.remote_addr or '127.0.0.1').split(',')[0].strip()
            key = f"{scope}:{client_ip}"
            now = time.monotonic()
            cutoff = now - window_seconds

            with _LOCK:
                timestamps = [t for t in _BUCKETS.get(key, []) if t > cutoff]
                if len(timestamps) >= max_requests:
                    _BUCKETS[key] = timestamps
                    retry_after = max(1, int(window_seconds - (now - timestamps[0])))
                    resp = jsonify({
                        'error': 'Too many requests. Please wait before trying again.',
                        'code': 'RATE_LIMITED',
                        'retry_after': retry_after,
                    })
                    resp.headers['Retry-After'] = str(retry_after)
                    return resp, 429

                timestamps.append(now)
                _BUCKETS[key] = timestamps

            return fn(*args, **kwargs)
        return wrapper
    return decorator
