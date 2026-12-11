import _pdp


def _type_error(message):
    _pdp.tick()
    raise TypeError(message)


def _clamp_rgb(r, g, b):
    if not all(isinstance(component, int) for component in (r, g, b)):
        _type_error("color channels must be integers")
    return tuple(int(max(0, min(255, component))) for component in (r, g, b))


def color(r, g, b):
    rgb = _clamp_rgb(r, g, b)
    _pdp.tick()
    return rgb


def _components(value):
    if isinstance(value, str):
        return value, None, None
    if isinstance(value, (tuple, list)) and len(value) == 3:
        return _clamp_rgb(*value)
    _type_error("invalid color")


def _int(value):
    if not isinstance(value, int):
        _type_error("pixel coordinates and sizes must be integers")
    return value


def _bound(value):
    # MicroPython's JS bridge truncates Python integers to signed 32 bits.
    # Bound both rectangle endpoints so their difference also fits.
    return int(max(-(1 << 30), min((1 << 30) - 1, value)))


def set_pixel(x, y, color):
    if not _pdp.set_pixel(_bound(_int(x)), _bound(_int(y)), *_components(color)):
        raise TypeError("invalid color")


def get_pixel(x, y):
    return tuple(_pdp.get_pixel(_bound(_int(x)), _bound(_int(y))))


def fill_rect(x, y, w, h, color):
    x, y = _int(x), _int(y)
    right, bottom = _bound(x + _int(w)), _bound(y + _int(h))
    x, y = _bound(x), _bound(y)
    if not _pdp.fill_rect(x, y, right - x, bottom - y, *_components(color)):
        raise TypeError("invalid color")


def draw_string(text, x, y, color="black", background="white"):
    if not isinstance(text, str):
        _type_error("draw_string expects text")
    if not _pdp.draw_string(
        text, _bound(_int(x)), _bound(_int(y)), *_components(color), *_components(background)
    ):
        raise TypeError("invalid color")
