---
title: "Projet : La cueillette"
summary: "Déplace un panier, attrape les fruits mûrs et laisse tomber les fruits pourris."
kind: projet
game:
  title: La cueillette
  instructions: "Déplace le panier avec les flèches gauche et droite. Attrape les fruits orange et évite les bruns."
prediction:
  question: "Tu attrapes deux fruits mûrs et laisses tomber un fruit brun entre les deux. Tu avais trois vies. Quel est le résultat ?"
  options:
    - { label: "2 points, 3 vies", correct: true, feedback: "Les deux fruits mûrs rapportent chacun un point. Laisser passer le fruit brun préserve tes vies." }
    - { label: "2 points, 2 vies", feedback: "Un fruit brun coûte une vie seulement si tu l’attrapes." }
    - { label: "3 points, 3 vies", feedback: "Le fruit brun évité préserve tes vies. Seuls les deux fruits mûrs donnent des points." }
hint: "Compte les prises mûres dans une variable distincte du score. Une perte de vie ou un bonus ramène ce compteur à zéro."
observe: "Prends trois fruits mûrs en évitant les bruns. Le score doit passer de 2 à 4. Rate ensuite un fruit mûr pour tester la remise à zéro de la série."
starter: |
  from kandinsky import *
  from ion import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)

  def deplace(panier):
      if keydown(KEY_LEFT):
          return max(0, panier - 7)
      if keydown(KEY_RIGHT):
          return min(272, panier + 7)
      return panier

  panier = 136
  fill_rect(panier, 188, 48, 12, bleu)
  while True:
      nx = deplace(panier)
      if nx != panier:
          fill_rect(panier, 188, 48, 12, blanc)
          panier = nx
          fill_rect(panier, 188, 48, 12, bleu)
      sleep(0.06)
solution: |
  from kandinsky import *
  from ion import *
  from random import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  orange = color(255, 130, 0)
  brun = color(110, 75, 35)

  def deplace(panier):
      if keydown(KEY_LEFT):
          return max(0, panier - 7)
      if keydown(KEY_RIGHT):
          return min(272, panier + 7)
      return panier

  def prise(x, y, panier):
      return x < panier + 48 and panier < x + 14 and y < 200 and 188 < y + 14

  def tableau(score, vies):
      draw_string("Score : " + str(score) + "   ", 10, 4)
      draw_string("Vies : " + str(vies) + "   ", 190, 4)

  while True:
      fill_rect(0, 0, 320, 222, blanc)
      panier, x, y = 136, 153, 32
      score, vies, tour, serie = 0, 3, 0, 0
      pourri = False
      tableau(score, vies)
      fill_rect(panier, 188, 48, 12, bleu)
      fill_rect(x, y, 14, 14, orange)
      while vies > 0:
          fill_rect(x, y, 14, 14, blanc)
          nx = deplace(panier)
          if nx != panier:
              fill_rect(panier, 188, 48, 12, blanc)
              panier = nx
              fill_rect(panier, 188, 48, 12, bleu)
          y = y + 8
          attrape = prise(x, y, panier)
          if attrape or y > 208:
              if attrape and not pourri:
                  score = score + 1
                  serie = serie + 1
                  if serie == 3:
                      score = score + 1
                      serie = 0
              elif attrape or not pourri:
                  vies = vies - 1
                  serie = 0
              tableau(score, vies)
              tour = tour + 1
              x = randint(max(0, panier - 126), min(306, panier + 126))
              y = 32
              pourri = tour % 3 == 1
          couleur = orange
          if pourri:
              couleur = brun
          fill_rect(x, y, 14, 14, couleur)
          sleep(0.06)

      draw_string("OK pour rejouer", 75, 100)
      while keydown(KEY_OK):
          sleep(0.05)
      while not keydown(KEY_OK):
          sleep(0.05)
defi: |
  Donne **un point en plus** après trois fruits mûrs attrapés d’affilée. Ensuite, la série repart de zéro. Une vie perdue interrompt la série. Un fruit pourri évité n’interrompt pas la série.
golden:
  ms: 3100
  keys:
    - {at: 1200, key: KEY_RIGHT, down: true}
    - {at: 1510, key: KEY_RIGHT, down: false}
  seed: 11
---

Tu vas faire une cueillette avec les flèches. Attrape les fruits orange et évite les bruns. Un fruit mûr manqué ou un fruit pourri attrapé coûte une vie. Tu commences avec trois vies.

## 1. Prépare le panier

Essaie le code de départ. La fonction `deplace` reçoit la position du panier et renvoie la suivante. Avec la flèche de gauche, elle retire 7 pixels en s’arrêtant à 0. Avec celle de droite, elle ajoute 7 jusqu’à 272. Le panier fait 48 pixels de large, d’où cette limite. Sans flèche, la position reste la même. La boucle garde le panier à la hauteur 188. Remplace les deux 7 dans `deplace` par des 4 pour essayer un panier plus lent. Remets ensuite les valeurs de départ.

## 2. Vérifie une prise

```python
from kandinsky import *

def prise(x, y, panier):
    return x < panier + 48 and panier < x + 14 and y < 200 and 188 < y + 14

fill_rect(136, 188, 48, 12, color(0, 0, 255))
fill_rect(153, 179, 14, 14, color(255, 130, 0))
draw_string(str(prise(153, 179, 136)), 10, 45)
```

`prise` reçoit le coin du fruit et la position horizontale du panier. Ses deux premiers tests comparent les bords gauche et droit, avec les largeurs 14 et 48. Les deux derniers comparent les hauteurs. Pour le panier, la hauteur va de 188 à 200. L’exemple affiche `True`. Essaie avec le fruit en `(153, 164)` dans le dessin et l’appel. Il manque alors des pixels en hauteur pour le contact.

## 3. Lance une partie

Garde `deplace` dans l’éditeur et insère `prise` avant la boucle de jeu. Ajoute `from random import *` aux imports. Garde aussi le blanc et le bleu déjà définis. Remplace tout ce qui suit les fonctions par la partie ci-dessous. Le bloc contient ces mêmes fonctions pour que tu puisses l’essayer seul.

```python jeu
from kandinsky import *
from ion import *
from random import *
from time import *

blanc = color(255, 255, 255)
bleu = color(0, 0, 255)

def deplace(panier):
    if keydown(KEY_LEFT):
        return max(0, panier - 7)
    if keydown(KEY_RIGHT):
        return min(272, panier + 7)
    return panier

def prise(x, y, panier):
    return x < panier + 48 and panier < x + 14 and y < 200 and 188 < y + 14

while True:
    fill_rect(0, 0, 320, 222, blanc)
    panier, x, y = 136, 153, 32
    score, vies, tour = 0, 3, 0
    pourri = False
    fill_rect(panier, 188, 48, 12, bleu)
    draw_string("Score : 0", 10, 4)
    draw_string("Vies : 3", 190, 4)
    while vies > 0:
        fill_rect(x, y, 14, 14, blanc)
        nx = deplace(panier)
        if nx != panier:
            fill_rect(panier, 188, 48, 12, blanc)
            panier = nx
            fill_rect(panier, 188, 48, 12, bleu)
        y = y + 8
        attrape = prise(x, y, panier)
        if attrape or y > 208:
            if attrape and not pourri:
                score = score + 1
            elif attrape or not pourri:
                vies = vies - 1
            tour = tour + 1
            x = randint(max(0, panier - 126), min(306, panier + 126))
            y = 32
            pourri = tour % 3 == 1
            draw_string("Score : " + str(score), 10, 4)
            draw_string("Vies : " + str(vies), 190, 4)
        couleur = color(255, 130, 0)
        if pourri:
            couleur = color(110, 75, 35)
        fill_rect(x, y, 14, 14, couleur)
        sleep(0.06)
    draw_string("OK pour rejouer", 75, 100)
    while keydown(KEY_OK):
        sleep(0.05)
    while not keydown(KEY_OK):
        sleep(0.05)
```

À chaque tour de la boucle, efface le fruit et calcule le déplacement du panier. Descends ensuite le fruit de 8 pixels. Quand tu l’attrapes ou qu’il dépasse 208, décide du résultat avant de préparer le suivant. Une prise mûre donne un point. Dans l’autre branche, `attrape` désigne une prise pourrie et `not pourri` désigne un fruit mûr manqué. Si rien de cela n’arrive, le fruit brun est tombé sans dommage.

`tour` compte les fruits déjà tombés ou attrapés. Le premier fruit part du milieu. Le suivant prend 18 tours pour atteindre la ligne 176, où la prise devient possible. En 18 tours, le panier peut parcourir 126 pixels. La fonction `randint` tire la place du fruit à 126 pixels au plus du panier. Les bornes 0 et 306 gardent les 14 pixels du fruit à l’écran. Le reste `tour % 3` rend bruns les fruits 1, 4, 7 et les suivants de la même série. On compte à partir de zéro.

Dès que le fruit touche le panier, remonte le fruit avant de le redessiner. Leurs couleurs restent ainsi séparées. Les compteurs sont en haut. Redessine-les après chaque fruit, au moment où les points ou les vies peuvent changer. Les attentes à la fin relancent la boucle extérieure après une nouvelle pression sur OK.

Pour préparer le défi, garde une variable `serie` à côté de `score`. Remets-la à zéro à chaque nouvelle partie et à chaque vie perdue. Observe le score après trois prises mûres en laissant passer au moins un fruit brun.
