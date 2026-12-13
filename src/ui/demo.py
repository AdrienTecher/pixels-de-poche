from kandinsky import fill_rect, set_pixel
from time import sleep

encre = (24, 24, 64)
ciel = (40, 48, 120)
mer = (40, 56, 144)
ecume = (128, 164, 232)
# Essaie de changer la couleur de la lampe.
lumiere = (248, 216, 112)
blanc = (248, 244, 216)


def dessine_le_phare():
    fill_rect(0, 0, 320, 222, ciel)
    fill_rect(0, 134, 320, 88, mer)
    for x, y, largeur in [(18, 19, 3), (56, 35, 2), (89, 15, 2),
                          (176, 21, 3), (205, 87, 2), (294, 58, 2),
                          (45, 99, 2), (273, 104, 3), (309, 13, 2)]:
        fill_rect(x, y, largeur, largeur, blanc)
    for x, y, largeur in [(14, 147, 30), (278, 153, 27), (54, 185, 48),
                          (212, 169, 31), (11, 209, 34), (248, 201, 49)]:
        fill_rect(x, y, largeur, 2, ecume)
    fill_rect(85, 151, 92, 9, encre)
    fill_rect(100, 144, 64, 9, encre)
    fill_rect(113, 137, 37, 8, encre)
    fill_rect(123, 87, 21, 51, blanc)
    fill_rect(123, 100, 21, 9, (208, 100, 80))
    fill_rect(123, 119, 21, 9, (208, 100, 80))
    fill_rect(119, 72, 29, 15, encre)
    fill_rect(123, 74, 21, 10, lumiere)
    fill_rect(117, 69, 33, 3, encre)
    fill_rect(124, 65, 19, 4, encre)
    fill_rect(131, 56, 3, 10, encre)


def faisceau(phase):
    for x in range(148, 312):
        y = 78 + (x - 148) * (phase - 12) // 66
        fill_rect(x, y, 1, 2 + (x - 148) // 17, lumiere)
    for ligne in range(6):
        largeur = 17 + (ligne * 11 + phase) % 31
        fill_rect(133 - largeur // 2, 167 + ligne * 8, largeur, 2, lumiere)
    set_pixel(133, 78, blanc)


dessine_le_phare()
image = 0
while True:
    # Le faisceau fait un aller-retour en 38 images.
    faisceau(min(image, 38 - image))
    sleep(0.13)
    dessine_le_phare()
    image = (image + 1) % 38
