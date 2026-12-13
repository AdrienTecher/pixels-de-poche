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
      if x == 219:
          assert get_pixel(x, 50) == bleu_attendu, "Il manque le dernier pixel bleu. As-tu inclus x = 219 ?\n(219, 50)"
      assert get_pixel(x, 50) == bleu_attendu, "Utilise le bleu demandé sur chaque pixel de x = 100 à x = 219.\n" + str((x, 50))
      for y in (49, 51):
          assert get_pixel(x, y) != bleu_attendu, "Trace la ligne sur une seule rangée de pixels.\n" + str((x, y))
  assert get_pixel(99, 50) != bleu_attendu, "Fais commencer la ligne à x = 100.\n(99, 50)"
  assert get_pixel(220, 50) != bleu_attendu, "Fais finir la ligne à x = 219.\n(220, 50)"
golden:
  ms: 500
---

Chaque petit carré de l’écran est un **pixel**. Son adresse s’écrit `(x, y)`. Commence en haut à gauche, en `(0, 0)`.

Pour trouver `x`, compte les colonnes vers la droite, de 0 à 319. Pour trouver `y`, compte les lignes **vers le bas**, de 0 à 221.

## Allumer un pixel

Appuie sur **Exécuter** dans l’éditeur. Cherche le point rouge au centre de l’écran. Il n’occupe qu’une case sur les 71 040 de l’écran !

Pour le voir à la loupe, passe la souris sur l’écran ou garde le doigt posé dessus. À l’arrêt, les flèches déplacent la loupe d’un pixel. **Repère** affiche ou masque la grille.

La première ligne donne accès aux outils de dessin du module `kandinsky`. Avec `set_pixel(x, y, couleur)`, tu colories un seul pixel.

```python
from kandinsky import *

set_pixel(160, 111, color(255, 0, 0))
```

`color(rouge, vert, bleu)` fabrique une couleur en mélangeant trois lumières, chacune de 0 à 255. Ici, rouge au maximum et rien d’autre : du rouge.

Remplace `111` par `171` et relance. Touche les coordonnées sous l’écran, entre `160` et `171`, puis choisis **Viser**. Le point a-t-il bougé comme tu l’avais prévu ?

## Tracer une ligne pixel après pixel

Pour tracer une ligne, on allume des pixels voisins les uns après les autres. Une boucle `for` le fait à ta place :

```python
from kandinsky import *

for x in range(100, 200):
    set_pixel(x, 30, color(0, 0, 0))
```

`range(100, 200)` donne tous les nombres de 100 à 199. À chaque tour, `x` avance d’un cran et un nouveau pixel s’allume.
