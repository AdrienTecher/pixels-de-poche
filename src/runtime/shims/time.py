import _pdp


def sleep(seconds):
    if not isinstance(seconds, (int, float)):
        raise TypeError("sleep duration must be a number")
    # NaN also fails the positive-duration comparison.
    ms = int(min(seconds, 2147483.647) * 1000) if seconds > 0 else 0
    if _pdp.sleep(ms):
        raise KeyboardInterrupt


def monotonic():
    return float(_pdp.monotonic())
