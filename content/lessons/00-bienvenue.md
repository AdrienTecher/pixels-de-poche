---
title: "Ton premier pixel"
summary: "L’écran fait 320 sur 222 pixels. Tu vas en allumer un, puis une ligne."
kind: dessin
prediction:
  question: "Le pixel rouge est en (160, 111). Tu gardes x à 160 et tu passes y à 171. Où se retrouve le pixel ?"
  options:
    - { label: "À droite", feedback: "Pour aller à droite, il faudrait augmenter x. Ici, le pixel reste dans la colonne 160." }
    - { label: "Plus bas", correct: true, feedback: "Les lignes se comptent depuis le haut. En passant de 111 à 171, tu descends de 60 pixels." }
    - { label: "Plus haut", feedback: "L’origine de cet écran est en haut à gauche. Regarde dans quel sens les numéros de ligne augmentent." }
hint: "Dans range, la deuxième borne est exclue. Quel nombre vient juste après le dernier x à colorier ?"
observe: "À la loupe, vérifie les deux bouts de la ligne. Le pixel (219, 50) est bleu et son voisin de droite est blanc."
starter: |
  from kandinsky import *

  set_pixel(160, 111, color(255, 0, 0))
solution: |
  from kandinsky import *

  for x in range(100, 220):
      set_pixel(x, 50, color(0, 0, 255))
defi: |
  Trace une ligne horizontale de `x = 100` à `x = 219` sur `y = 50`.
  Utilise le bleu `color(0, 0, 255)` sur une seule rangée de pixels.
check: |
  from kandinsky import color as couleur_attendue

  bleu_attendu = couleur_attendue(0, 0, 255)
  for x in range(100, 220):
      assert get_pixel(x, 50) == bleu_attendu, "Utilise le bleu demandé sur chaque pixel de x = 100 à x = 219."
      assert get_pixel(x, 49) != bleu_attendu and get_pixel(x, 51) != bleu_attendu, "Trace la ligne sur une seule rangée de pixels."
  assert get_pixel(99, 50) != bleu_attendu, "Fais commencer la ligne à x = 100."
  assert get_pixel(220, 50) != bleu_attendu, "Fais finir la ligne à x = 219."
golden:
  ms: 500
---

L’écran de ta calculatrice est une grille de petits carrés lumineux : les **pixels**. Il y en a 320 dans la largeur et 222 dans la hauteur.

Chaque pixel a une adresse, deux nombres `(x, y)` :

- `x` compte les colonnes, de 0 à gauche jusqu’à 319 à droite ;
- `y` compte les lignes, de 0 **en haut** jusqu’à 221 en bas.

Attention, `y` descend. Dans le repère que tu utilises en maths, il monte. Le pixel `(0, 0)` est le coin en haut à gauche.

Passe ta souris sur l’écran de la calculatrice. La loupe t’affiche l’adresse du pixel que tu survoles.

## Allumer un pixel

Le module `kandinsky` dessine sur l’écran. La fonction `set_pixel(x, y, couleur)` colore un seul pixel :

```python
from kandinsky import *

set_pixel(160, 111, color(255, 0, 0))
```

`color(rouge, vert, bleu)` fabrique une couleur en mélangeant trois lumières, chacune de 0 à 255. Ici, rouge au maximum et rien d’autre : du rouge.

Lance le programme avec **Exécuter**, puis cherche ton pixel au milieu de l’écran. Il est minuscule, et c’est normal.

## Tracer une ligne pixel après pixel

Pour tracer une ligne, on allume des pixels voisins les uns après les autres. Une boucle `for` le fait à ta place :

```python
from kandinsky import *

for x in range(100, 200):
    set_pixel(x, 30, color(0, 0, 0))
```

`range(100, 200)` donne tous les nombres de 100 à 199. À chaque tour, `x` avance d’un cran et un nouveau pixel s’allume.
