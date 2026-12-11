import math as _math

import _pdp


def sleep(seconds):
    if not isinstance(seconds, (int, float)):
        _pdp.tick()
        raise TypeError("sleep duration must be a number")
    seconds = float(seconds)
    if seconds < 0 or not _math.isfinite(seconds):
        _pdp.tick()
        raise ValueError("sleep duration must be finite and non-negative")
    _pdp.sleep(seconds)


def monotonic():
    return float(_pdp.monotonic())
