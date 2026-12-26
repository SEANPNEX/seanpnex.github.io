---
title: Erreurs
---

# Méthodes quantitatives — erreurs de quiz

## 2026-10-23 — Régression multiple (M1)

**Q1 :** Citer les hypothèses du modèle de régression multiple.

**Ma réponse :** A omis l’indépendance des erreurs.

**Correct :** Linéarité ; homoscédasticité ; **indépendance des erreurs (absence d’autocorrélation)** ; normalité des erreurs ; indépendance des $X$ (absence de multicolinéarité **parfaite**, $X$ non aléatoires).

**Écart :** A manqué l’hypothèse d’absence d’autocorrélation.

**Q2 :** Interpréter un coefficient de pente dans une régression multiple.

**Ma réponse :** Variation de $Y$ pour une variation d’une unité de $X_j$.

**Correct :** Variation attendue de $Y$ pour une variation d’une unité de $X_j$, **en maintenant tous les autres $X$ constants** ; c’est donc un coefficient de régression **partiel**. $b_0$ est la valeur attendue de $Y$ lorsque tous les $X$ valent 0.

**Écart :** A omis « en maintenant tous les autres $X$ constants ».

## 2026-11-15 — Séries temporelles (M5)

**Q :** Un modèle AR(1) est estimé sur la série différenciée au premier ordre $y_t=x_t-x_{t-1}$ : $y_t=b_0+b_1 y_{t-1}+\varepsilon_t$. La pente vaut 0,052 ($t=0,585$) et la constante est non significative ($t=-1,13$). Quel processus la série d’origine $x_t$ suit-elle ?

**Ma réponse :** Stationnaire en covariance.

**Correct :** Marche aléatoire (sans dérive). Aucun des deux coefficients de l’AR(1) sur la série différenciée ne diffère significativement de 0, ce qui est cohérent avec $b_0=0$ et $b_1=0$ : une marche aléatoire différenciée au premier ordre est simplement $y_t=\varepsilon_t$, il ne reste donc rien à prévoir. La série d’origine est l’AR(1) en niveau avec $b_0=0$ et $b_1=1$, $x_t=x_{t-1}+\varepsilon_t$. Elle possède une racine unitaire et n’est donc pas stationnaire en covariance ($\operatorname{Var}(x_t)=(t-1)\sigma^2$ croît sans borne) et son niveau de retour à la moyenne $b_0/(1-b_1)$ est indéfini ($0/0$). La différence première est stationnaire en covariance ; c’est précisément la preuve que la série d’origine est une marche aléatoire, qui ne l’est pas.

**Écart :** A choisi stationnaire en covariance.
