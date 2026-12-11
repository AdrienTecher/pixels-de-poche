import _pdp

# BasicColor primaries and the Escher palette used by Color::Parse.
_palette = {
    "blue": 0x0000ff, "b": 0x0000ff, "red": 0xff0000, "r": 0xff0000,
    "green": 0x50c102, "g": 0x50c102, "yellow": 0xffff00, "y": 0xffff00,
    "black": 0, "k": 0, "white": 0xffffff, "w": 0xffffff,
    "brown": 0x8d7350, "pink": 0xff99aa, "orange": 0xfe871f,
    "purple": 0x6e2d79, "gray": 0xa7a7a7, "grey": 0xa7a7a7,
    "cyan": 0x00ffff, "magenta": 0xff0588,
}


def _channel(value):
    if not isinstance(value, (int, float)):
        raise TypeError("color channels must be numbers")
    return int(value) & 255


def _rgb565(value):
    if isinstance(value, str):
        rgb = _palette.get(value)
        if rgb is None:
            if value.startswith("#"):
                if len(value) != 7:
                    raise ValueError("RGB hex values are 6 bytes long")
                rgb = int(value[1:], 16)
            else:
                level = float(value)
                if not 0 <= level <= 1:
                    raise ValueError("Gray levels are between 0.0 and 1.0")
                rgb = int(255 * level) * 0x010101
        return ((rgb >> 8) & 0xf800) | ((rgb >> 5) & 0x07e0) | ((rgb >> 3) & 31)
    if not isinstance(value, (tuple, list)) or len(value) != 3:
        raise TypeError("Color needs 3 components")
    return ((_channel(value[0]) >> 3) << 11
            | (_channel(value[1]) >> 2) << 5 | _channel(value[2]) >> 3)


def _rgb888(packed):
    r, g, b = packed >> 11, (packed >> 5) & 63, packed & 31
    return (r << 3 | r >> 2, g << 2 | g >> 4, b << 3 | b >> 2)


def color(*args):
    _pdp.tick()
    if len(args) == 1:
        return _rgb888(_rgb565(args[0]))
    if len(args) == 3:
        return _rgb888(_rgb565(args))
    raise TypeError("color takes 1 or 3 arguments")


def _int(value):
    if not isinstance(value, int):
        raise TypeError("pixel coordinates and sizes must be integers")
    if not -(1 << 30) <= value < (1 << 30):
        raise OverflowError("overflow converting long int to machine word")
    return value


def set_pixel(x, y, color):
    _pdp.set_pixel(_int(x), _int(y), _rgb565(color))


def get_pixel(x, y):
    return _rgb888(_pdp.get_pixel(_int(x), _int(y)))


def fill_rect(x, y, w, h, color):
    _pdp.fill_rect(_int(x), _int(y), _int(w), _int(h), _rgb565(color))


def draw_string(text, x, y, color="black", background="white"):
    if not isinstance(text, str):
        raise TypeError("draw_string expects text")
    _pdp.draw_string(text, _int(x), _int(y), _rgb565(color), _rgb565(background))
