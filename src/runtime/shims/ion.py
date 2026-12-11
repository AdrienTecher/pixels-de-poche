import _pdp


def keydown(key):
    if not isinstance(key, int):
        _pdp.tick()
        raise TypeError("key must be an integer")
    return _pdp.keydown(int(key) if 0 <= key < _KEY_SLOTS else -1)


# The runtime appends the key constants from contract.ts.
