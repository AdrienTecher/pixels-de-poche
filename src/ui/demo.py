from kandinsky import fill_rect, set_pixel
from time import sleep

INK = (24, 24, 64)
SKY = (40, 48, 120)
WATER = (40, 56, 144)
FOAM = (128, 164, 232)
LIGHT = (248, 216, 112)
PAPER = (248, 244, 216)


def coast():
    fill_rect(0, 0, 320, 222, SKY)
    fill_rect(0, 134, 320, 88, WATER)
    for x, y, w in [(18, 19, 3), (56, 35, 2), (89, 15, 2),
                    (176, 21, 3), (205, 87, 2), (294, 58, 2),
                    (45, 99, 2), (273, 104, 3), (309, 13, 2)]:
        fill_rect(x, y, w, w, PAPER)
    for x, y, w in [(14, 147, 30), (278, 153, 27), (54, 185, 48),
                    (212, 169, 31), (11, 209, 34), (248, 201, 49)]:
        fill_rect(x, y, w, 2, FOAM)
    fill_rect(85, 151, 92, 9, INK)
    fill_rect(100, 144, 64, 9, INK)
    fill_rect(113, 137, 37, 8, INK)
    fill_rect(123, 87, 21, 51, PAPER)
    fill_rect(123, 100, 21, 9, (208, 100, 80))
    fill_rect(123, 119, 21, 9, (208, 100, 80))
    fill_rect(119, 72, 29, 15, INK)
    fill_rect(123, 74, 21, 10, LIGHT)
    fill_rect(117, 69, 33, 3, INK)
    fill_rect(124, 65, 19, 4, INK)
    fill_rect(131, 56, 3, 10, INK)


def signal(phase):
    for x in range(148, 312):
        y = 78 + (x - 148) * (phase - 12) // 66
        fill_rect(x, y, 1, 2 + (x - 148) // 17, LIGHT)
    for row in range(6):
        w = 17 + (row * 11 + phase) % 31
        fill_rect(133 - w // 2, 167 + row * 8, w, 2, LIGHT)
    set_pixel(133, 78, PAPER)


coast()
frame = 0
while True:
    signal(min(frame, 38 - frame))
    sleep(0.13)
    # The signal sweeps out to sea and returns to the horizon.
    coast()
    frame = (frame + 1) % 38
