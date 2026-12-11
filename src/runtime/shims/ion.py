import _pdp


def keydown(key):
    if not isinstance(key, int):
        raise TypeError("key must be an integer")
    if not -(1 << 30) <= key < (1 << 30):
        raise OverflowError("overflow converting long int to machine word")
    return _pdp.keydown(key)


# The runtime appends the key constants from contract.ts.
