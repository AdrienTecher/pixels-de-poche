---
title: "Ton premier pixel"
summary: "L'écran fait 320 sur 222 pixels. Tu vas en allumer un, puis une ligne."
kind: dessin
starter: |
  from kandinsky import *

  set_pixel(160, 111, color(255, 0, 0))
solution: |
  from kandinsky import *

  for x in range(100, 220):
      set_pixel(x, 50, color(0, 0, 255))
defi: |
  Trace une ligne **bleue** horizontale à la hauteur `y = 50`, de `x = 100` jusqu'à `x = 219`.
check: |
  for x in (100, 160, 219):
      assert get_pixel(x, 50) == (0, 0, 248), "Il manque du bleu en (" + str(x) + ", 50)."
  assert get_pixel(99, 50) != (0, 0, 248), "La ligne commence trop tôt : elle doit partir de x = 100."
golden:
  ms: 500
---

L'écran de ta calculatrice est une grille de petits carrés lumineux : les **pixels**. Il y en a 320 dans la largeur et 222 dans la hauteur.

Chaque pixel a une adresse, deux nombres `(x, y)` :

- `x` compte les colonnes, de 0 à gauche jusqu'à 319 à droite ;
- `y` compte les lignes, de 0 **en haut** jusqu'à 221 en bas.

Attention, `y` descend : c'est l'inverse du repère que tu utilises en maths. Le pixel `(0, 0)` est le coin en haut à gauche.

Passe ta souris sur l'écran de la calculatrice : la loupe t'affiche l'adresse du pixel que tu survoles.

## Allumer un pixel

Le module `kandinsky` dessine sur l'écran. La fonction `set_pixel(x, y, couleur)` colore un seul pixel :

```python
from kandinsky import *

set_pixel(160, 111, color(255, 0, 0))
```

`color(rouge, vert, bleu)` fabrique une couleur en mélangeant trois lumières, chacune de 0 à 255. Ici, rouge au maximum et rien d'autre : du rouge.

Lance le programme avec **Exécuter**, puis cherche ton pixel au milieu de l'écran. Il est minuscule, et c'est normal.

## Une ligne, c'est beaucoup de pixels

Pour tracer une ligne, on allume des pixels voisins les uns après les autres. Une boucle `for` le fait à ta place :

```python
from kandinsky import *

for x in range(100, 200):
    set_pixel(x, 30, color(0, 0, 0))
```

`range(100, 200)` donne tous les nombres de 100 à 199. À chaque tour, `x` avance d'un cran et un nouveau pixel s'allume.
