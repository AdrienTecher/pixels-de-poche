---
title: "Projet : Rebonds"
summary: "Renvoie une balle avec une raquette et franchis trois murs de briques."
kind: projet
game:
  title: Rebonds
  instructions: "Déplace la raquette avec les flèches gauche et droite. Renvoie la balle pour casser les briques."
prediction:
  question: "La balle va de 3 pixels vers la droite et de 4 vers le bas. Elle rebondit au milieu de la raquette. Dans quel sens repart-elle ?"
  options:
    - { label: "En bas à droite", feedback: "Si elle continuait vers le bas, elle traverserait la raquette." }
    - { label: "En haut à gauche", feedback: "Pour aller à gauche, il faudrait aussi inverser son déplacement horizontal." }
    - { label: "En haut à droite", correct: true, feedback: "Le déplacement vertical change de signe. Au milieu, la balle garde son mouvement horizontal." }
hint: "Repère le centre de la balle par rapport au bord gauche de la raquette. Compare cette distance aux deux limites qui séparent les trois zones."
observe: "Relance trois fois. Place le bord gauche, le centre puis le bord droit sous la balle. Compare les trois trajectoires après le premier contact."
starter: |
  from kandinsky import *

  bleu = color(0, 0, 255)
  orange = color(255, 130, 0)

  def mur(niveau):
      briques = []
      for ligne in range(niveau):
          for colonne in range(5):
              x, y = 18 + colonne * 58, 54 + ligne * 20
              briques.append((x, y))
              fill_rect(x, y, 52, 14, orange)
              fill_rect(x, y, 52, 3, color(255, 202, 80))
              fill_rect(x, y + 11, 52, 3, color(183, 62, 18))
      return briques

  briques = mur(1)
  fill_rect(136, 198, 56, 10, bleu)
  fill_rect(156, 168, 10, 10, bleu)
solution: |
  from kandinsky import *
  from ion import *
  from time import *

  blanc = color(255, 255, 255)
  bleu = color(0, 0, 255)
  orange = color(255, 130, 0)

  def mur(niveau):
      briques = []
      for ligne in range(niveau):
          for colonne in range(5):
              x, y = 18 + colonne * 58, 54 + ligne * 20
              briques.append((x, y))
              fill_rect(x, y, 52, 14, orange)
              fill_rect(x, y, 52, 3, color(255, 202, 80))
              fill_rect(x, y + 11, 52, 3, color(183, 62, 18))
      return briques

  def impact(briques, x, y):
      if y + 10 <= 54 or y >= 108:
          return None
      for i in range(len(briques)):
          bx, by = briques[i]
          if x < bx + 52 and bx < x + 10 and y < by + 14 and by < y + 10:
              return i
      return None

  def retire(briques, i):
      bx, by = briques.pop(i)
      fill_rect(bx, by, 52, 14, blanc)

  def dessine_raquette(raquette):
      fill_rect(raquette, 198, 56, 10, bleu)
      fill_rect(raquette + 18, 198, 20, 10, color(0, 140, 230))

  def manche(niveau):
      fill_rect(0, 0, 320, 222, blanc)
      draw_string("Niveau : " + str(niveau), 10, 4)
      briques = mur(niveau)
      raquette = 136
      x, y, dx, dy = 156, 168, 3, 4
      dessine_raquette(raquette)
      fill_rect(x, y, 10, 10, bleu)
      while briques:
          sleep(0.035)
          fill_rect(x, y, 10, 10, blanc)
          r = raquette
          if keydown(KEY_LEFT):
              r = max(0, raquette - 5)
          elif keydown(KEY_RIGHT):
              r = min(264, raquette + 5)
          if r != raquette:
              fill_rect(raquette, 198, 56, 10, blanc)
              raquette = r
              dessine_raquette(raquette)

          nx = x + dx
          if nx < 0 or nx > 310:
              nx = max(0, min(310, nx))
              dx = -dx
          i = impact(briques, nx, y)
          if i is not None:
              retire(briques, i)
              nx, dx = x, -dx

          ny = y + dy
          if ny < 26:
              ny, dy = 26, -dy
          i = impact(briques, nx, ny)
          if i is not None:
              retire(briques, i)
              ny, dy = y, -dy

          if dy > 0 and y + 10 <= 198 and ny + 10 >= 198:
              if nx + 10 <= raquette or nx >= raquette + 56:
                  return False
              ny, dy = 188, -dy
              centre = nx + 5 - raquette
              if centre < 18:
                  dx = -5
              elif centre >= 38:
                  dx = 5

          x, y = nx, ny
          fill_rect(x, y, 10, 10, bleu)
      return True

  while True:
      niveau = 1
      while niveau <= 3 and manche(niveau):
          niveau = niveau + 1
      fill_rect(48, 76, 224, 64, blanc)
      if niveau == 4:
          draw_string("Trois murs franchis", 58, 83)
      else:
          draw_string("Balle perdue", 58, 83)
      draw_string("OK pour rejouer", 58, 112)
      while keydown(KEY_OK):
          sleep(0.05)
      while not keydown(KEY_OK):
          sleep(0.05)
defi: |
  Fais repartir la balle vers la gauche si elle touche le tiers gauche de la raquette. Fais-la repartir vers la droite si elle touche le tiers droit. Garde le même mouvement horizontal si elle touche le milieu. Essaie de viser des briques différentes en lançant la balle de la même façon.
golden:
  ms: 4600
  keys:
    - {at: 1370, key: KEY_LEFT, down: true}
    - {at: 1530, key: KEY_LEFT, down: false}
  seed: 13
---

Tu vas renvoyer une balle carrée vers un mur de briques. La raquette suit les flèches. Quand le mur disparaît, le niveau suivant ajoute une rangée. Tu gagnes si tu franchis trois murs.

## 1. Construis le mur

Lance le code de départ. Dans `mur(niveau)`, chaque ligne donne une rangée de cinq briques. Le coin de chaque brique se calcule à partir de la ligne et de la colonne. Les briques mesurent 52 pixels sur 14. Leurs coins sont espacés de 58 pixels à l’horizontale et de 20 à la verticale. La bande claire en haut et la bande sombre en bas donnent du relief. Vérifie que le bas de la bande sombre coïncide avec celui de la brique.

La méthode `append((x, y))` ajoute le coin de la brique à la fin de la liste `briques`. Avec `return briques`, on récupère cette liste pour les collisions. Essaie `mur(2)` pour obtenir deux rangées.

## 2. Repère la brique touchée

Ajoute `impact` après `mur` dans l’éditeur. Exécute le bloc seul pour vérifier le numéro de la brique touchée.

```python
from kandinsky import *

def impact(briques, x, y):
    if y + 10 <= 54 or y >= 108:
        return None
    for i in range(len(briques)):
        bx, by = briques[i]
        if x < bx + 52 and bx < x + 10 and y < by + 14 and by < y + 10:
            return i
    return None

fill_rect(18, 54, 52, 14, color(255, 130, 0))
fill_rect(44, 64, 10, 10, color(0, 0, 255))
draw_string(str(impact([(18, 54)], 44, 64)), 10, 4)
```

`impact` reçoit la liste des briques encore là et le coin de la balle. La balle peut être entièrement hors de la bande des briques. La fonction peut alors renvoyer `None` tout de suite. Ce mot représente ici l’absence de contact. Sinon, teste les quatre bords comme dans la leçon sur les collisions. Dès qu’une brique est touchée, renvoie son numéro dans la liste. L’exemple affiche 0 pour la première brique. Essaie de déplacer la balle à `y = 68` dans le dessin et l’appel.

## 3. Fais rebondir la balle

Garde `mur` et `impact`. Ajoute `from ion import *` et `from time import *` aux imports. Ajoute `blanc` à côté de `bleu` et `orange`.
La balle fait 10 pixels de côté. La raquette a son haut à 198 et reste dans l’intervalle de 0 à 264.
Enlève le dessin de départ en bas de l’éditeur. Ajoute `retire`, `manche` et la boucle qui lance les manches. Tu peux aussi essayer le bloc complet.

```python jeu
from kandinsky import *
from ion import *
from time import *

blanc = color(255, 255, 255)
bleu = color(0, 0, 255)
orange = color(255, 130, 0)

def mur(niveau):
    briques = []
    for ligne in range(niveau):
        for colonne in range(5):
            x, y = 18 + colonne * 58, 54 + ligne * 20
            briques.append((x, y))
            fill_rect(x, y, 52, 14, orange)
            fill_rect(x, y, 52, 3, color(255, 202, 80))
            fill_rect(x, y + 11, 52, 3, color(183, 62, 18))
    return briques

def impact(briques, x, y):
    if y + 10 <= 54 or y >= 108:
        return None
    for i in range(len(briques)):
        bx, by = briques[i]
        if x < bx + 52 and bx < x + 10 and y < by + 14 and by < y + 10:
            return i
    return None

def retire(briques, i):
    bx, by = briques.pop(i)
    fill_rect(bx, by, 52, 14, blanc)

def manche(niveau):
    fill_rect(0, 0, 320, 222, blanc)
    draw_string("Niveau : " + str(niveau), 10, 4)
    briques = mur(niveau)
    raquette = 136
    x, y, dx, dy = 156, 168, 3, 4
    fill_rect(raquette, 198, 56, 10, bleu)
    fill_rect(x, y, 10, 10, bleu)
    while briques:
        sleep(0.035)
        fill_rect(x, y, 10, 10, blanc)
        r = raquette
        if keydown(KEY_LEFT):
            r = max(0, raquette - 5)
        elif keydown(KEY_RIGHT):
            r = min(264, raquette + 5)
        if r != raquette:
            fill_rect(raquette, 198, 56, 10, blanc)
            raquette = r
            fill_rect(raquette, 198, 56, 10, bleu)

        nx = x + dx
        if nx < 0 or nx > 310:
            nx = max(0, min(310, nx))
            dx = -dx
        i = impact(briques, nx, y)
        if i is not None:
            retire(briques, i)
            nx, dx = x, -dx

        ny = y + dy
        if ny < 26:
            ny, dy = 26, -dy
        i = impact(briques, nx, ny)
        if i is not None:
            retire(briques, i)
            ny, dy = y, -dy

        if dy > 0 and y + 10 <= 198 and ny + 10 >= 198:
            if nx + 10 <= raquette or nx >= raquette + 56:
                return False
            ny, dy = 188, -dy

        x, y = nx, ny
        fill_rect(x, y, 10, 10, bleu)
    return True

while True:
    niveau = 1
    while niveau <= 3 and manche(niveau):
        niveau = niveau + 1
    fill_rect(48, 76, 224, 64, blanc)
    if niveau == 4:
        draw_string("Trois murs franchis", 58, 83)
    else:
        draw_string("Balle perdue", 58, 83)
    draw_string("OK pour rejouer", 58, 112)
    while keydown(KEY_OK):
        sleep(0.05)
    while not keydown(KEY_OK):
        sleep(0.05)
```

`retire` enlève la brique numéro `i` avec `pop(i)`. La fonction retrouve son coin et repeint juste ce rectangle en blanc. Dans `manche`, l’écran est effacé au départ du niveau. Pendant le jeu, tu effaces l’ancienne balle. Tu touches à la raquette seulement si elle a bougé.

La balle avance d’abord selon `dx`. Près d’un bord, bloque `nx` à 0 ou 310 et inverse `dx`. Si le déplacement rencontre une brique, retire-la, garde l’ancien `x` et inverse aussi le déplacement horizontal. Fais ensuite la même chose selon `dy`, avec le plafond à 26. Tester un axe après l’autre permet de savoir quelle direction inverser. Tu peux toucher deux briques dans un même tour, une pendant chaque déplacement.

En descendant, regarde si le bas de la balle atteint le haut de la raquette. Si leurs largeurs se recouvrent, pose la balle en `y = 188` et inverse `dy`. Si elle rate la raquette, `return False` termine la manche. Quand la liste des briques est vide, `return True` autorise le niveau suivant.

Dans la dernière boucle, une manche gagnée fait avancer `niveau`. Une manche perdue ou le passage au niveau 4 suffit pour afficher le résultat. Une nouvelle pression sur OK ramène au premier mur.

Pour modifier l’angle, calcule `nx + 5 - raquette` au moment du rebond. C’est l’écart entre le centre de la balle et le bord gauche de la raquette. Au-dessous de 18, choisis un `dx` négatif. À partir de 38, donne-lui une valeur positive. Entre ces deux seuils, il garde sa valeur. Dans le modèle, le bleu clair délimite cette zone du milieu. Elle commence à 18 et mesure 20 pixels.
