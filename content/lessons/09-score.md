---
title: "Des points, des vies et une revanche"
summary: "Fais une partie où chaque prise compte et où OK permet de rejouer."
kind: interactif
prediction:
  question: "Tu pars avec deux vies. Tu rates un carré, puis tu en attrapes deux. Avant tout bonus, combien reste-t-il de vies ?"
  options:
    - { label: "0", feedback: "Tu n’as raté qu’un carré. Les deux prises suivantes augmentent le score." }
    - { label: "1", correct: true, feedback: "Seul le carré raté coûte une vie. Les deux autres donnent deux points." }
    - { label: "3", feedback: "Un carré attrapé donne un point. Pense à compter séparément les points et les vies." }
hint: "Teste le score juste après avoir ajouté un point. Si tu fais le test à chaque tour, le jeu peut offrir plusieurs vies pour la même prise."
observe: "Attrape quatre carrés de suite. Tu dois avoir trois vies au troisième point et encore trois au quatrième. Perds-les puis relance avec OK."
starter: |
  from kandinsky import *

  score = 0
  vies = 2
  draw_string("Score : " + str(score), 10, 4)
  draw_string("Vies : " + str(vies), 190, 4)
  fill_rect(138, 185, 44, 12, color(0, 0, 255))
  fill_rect(153, 32, 14, 14, color(255, 130, 0))
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  orange = color(255, 130, 0)

  def tableau(score, vies):
      draw_string("Score : " + str(score) + "   ", 10, 4)
      draw_string("Vies : " + str(vies) + "   ", 190, 4)

  while True:
      fill_rect(0, 0, 320, 222, blanc)
      panier, y, score, vies = 138, 32, 0, 2
      tableau(score, vies)
      fill_rect(panier, 185, 44, 12, bleu)
      fill_rect(153, y, 14, 14, orange)
      while vies > 0:
          fill_rect(153, y, 14, 14, blanc)
          nx = panier
          if keydown(KEY_LEFT):
              nx = max(0, panier - 6)
          elif keydown(KEY_RIGHT):
              nx = min(276, panier + 6)
          if nx != panier:
              fill_rect(panier, 185, 44, 12, blanc)
              panier = nx
              fill_rect(panier, 185, 44, 12, bleu)
          y = y + 10
          if y + 14 > 185 and y < 197 and panier < 167 and panier + 44 > 153:
              score = score + 1
              if score == 3:
                  vies = vies + 1
              tableau(score, vies)
              y = 32
          elif y > 208:
              vies = vies - 1
              tableau(score, vies)
              y = 32
          fill_rect(153, y, 14, 14, orange)
          sleep(0.05)

      fill_rect(55, 74, 210, 64, blanc)
      draw_string("Fin de partie", 75, 82)
      draw_string("OK pour rejouer", 75, 106)
      while keydown(KEY_OK):
          sleep(0.05)
      while not keydown(KEY_OK):
          sleep(0.05)
defi: |
  Attrape le carré orange pour marquer un point. Avec deux vies au départ, accorde **une vie supplémentaire au troisième point**. Perds toutes tes vies. Vérifie ensuite que **OK** remet le score à zéro et redonne deux vies.
golden:
  ms: 7400
  keys:
    - {at: 2160, key: KEY_LEFT, down: true}
    - {at: 2850, key: KEY_LEFT, down: false}
    - {at: 5300, key: KEY_OK, down: true}
    - {at: 5600, key: KEY_OK, down: false}
  seed: 9
---

Tu vas donner deux vies à ton panier. Un carré attrapé rapporte un point. Un carré manqué coûte une vie. Quand tu n’as plus de vie, tu pourras relancer une partie avec OK.

## Afficher l’état de la partie

```python
from kandinsky import *

def tableau(score, vies):
    draw_string("Score : " + str(score) + "   ", 10, 4)
    draw_string("Vies : " + str(vies) + "   ", 190, 4)

score = 0
vies = 2
tableau(score, vies)
```

La fonction `tableau` reçoit le score et le nombre de vies. Les deux `str` en font du texte et les espaces effacent les anciens chiffres. Les compteurs occupent deux endroits, sur la ligne 4. Ils sont à 10 et 190 pixels du bord gauche.

Dans le code de départ, appelle cette fonction une première fois après avoir fixé les valeurs. Fais avancer le carré vers le bas dans une boucle `while vies > 0:`. Reprends le déplacement du panier avec les flèches et le test de la leçon précédente. À la prise, ajoute 1 à `score`. Si le carré dépasse `y = 208`, retire 1 à `vies`. Dans les deux cas, remonte le carré à `y = 32` et rappelle `tableau`.

## Attendre une nouvelle pression sur OK

```python
from kandinsky import *
from ion import *
from time import *

while True:
    draw_string("OK pour rejouer", 75, 106)
    while keydown(KEY_OK):
        sleep(0.05)
    while not keydown(KEY_OK):
        sleep(0.05)
    draw_string("Nouvelle partie", 75, 106)
    sleep(0.7)
```

La première boucle d’attente laisse le temps de relâcher OK si la touche était déjà tenue. La deuxième attend une pression, car `not` inverse la réponse de `keydown`. Chaque boucle fait une petite pause entre deux lectures. L’exemple affiche le départ pendant 0,7 seconde.

Pour rejouer, place toute la partie dans un `while True:`. En haut de cette grande boucle, efface l’écran une fois. Remets ensuite le panier au centre et le carré en haut. Remets le score à zéro et les vies à deux. Après la boucle de jeu, affiche la fin de partie. Place ensuite les deux attentes pour OK. La grande boucle revient alors aux valeurs de départ.
