// Bootstrap shared by the browser and the Node engine. It runs in its own Python module.
export const setupSource = `import builtins
import micropython
import random
import sys
import _pdp
import _pdp_time
import kandinsky
import ion

sys.modules["time"] = _pdp_time
_import = builtins.__import__
_poll = _pdp.poll
_schedule = micropython.schedule


def _device_import(name, *args):
    if name in ("math", "cmath", "random", "kandinsky", "ion", "time"):
        return _import(name, *args)
    if name.split(".")[0] in ("turtle", "matplotlib", "numpy", "ulab"):
        raise ImportError(name + " is not available on this page")
    raise ImportError("no module named '" + name + "' on the calculator")


def _input(*args):
    raise RuntimeError("input() is not available on this page")


def _positional(function):
    def call(*args):
        return function(*args)
    return call


def _service(count):
    # MicroPython services scheduled callbacks at VM safe points, including
    # backward jumps in loops with no Python calls or I/O.
    if count == 0:
        _poll()
    _schedule(_service, (count + 1) & 31)


def install(seed):
    random.seed(seed)
    for module, names in (
        (kandinsky, ("set_pixel", "get_pixel", "fill_rect", "draw_string")),
        (ion, ("keydown",)), (_pdp_time, ("sleep", "monotonic")),
    ):
        for name in names:
            setattr(module, name, _positional(getattr(module, name)))
    builtins.input = _input
    builtins.__import__ = _device_import
    _schedule(_service, 0)
`;
