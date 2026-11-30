#!/usr/bin/env python3
"""Scrape une URL et affiche son titre, ses liens et un extrait de texte."""

import argparse
import sys
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse
from urllib.request import Request, urlopen


class ExtracteurHTML(HTMLParser):
    """Extrait le titre, les href et le texte visible d'une page HTML."""

    def __init__(self) -> None:
        super().__init__()
        self.titre = ""
        self.liens: list[str] = []
        self.textes: list[str] = []
        self._dans_titre = False
        self._profondeur_ignoree = 0

    def handle_starttag(
        self, tag: str, attrs: list[tuple[str, str | None]]
    ) -> None:
        if tag in {"script", "style"}:
            self._profondeur_ignoree += 1
        elif tag == "title":
            self._dans_titre = True
        elif tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.liens.append(href)

    def handle_endtag(self, tag: str) -> None:
        if tag in {"script", "style"} and self._profondeur_ignoree:
            self._profondeur_ignoree -= 1
        elif tag == "title":
            self._dans_titre = False

    def handle_data(self, data: str) -> None:
        texte = data.strip()
        if not texte or self._profondeur_ignoree:
            return
        if self._dans_titre:
            self.titre += texte
        else:
            self.textes.append(texte)


def scraper(url: str, timeout: int = 10) -> dict[str, object]:
    """Récupère `url` et renvoie le titre, les liens absolus et le texte."""
    parties = urlparse(url)
    if parties.scheme not in {"http", "https"} or not parties.netloc:
        raise ValueError("l'URL doit être une adresse http:// ou https:// valide")

    requete = Request(
        url,
        headers={"User-Agent": "ScraperPython/1.0 (compatible; bot de test)"},
    )
    with urlopen(requete, timeout=timeout) as reponse:
        charset = reponse.headers.get_content_charset() or "utf-8"
        html = reponse.read().decode(charset, errors="replace")
        url_finale = reponse.geturl()

    extracteur = ExtracteurHTML()
    extracteur.feed(html)
    liens = list(dict.fromkeys(urljoin(url_finale, lien) for lien in extracteur.liens))

    return {
        "url": url_finale,
        "titre": extracteur.titre,
        "liens": liens,
        "texte": " ".join(extracteur.textes),
    }


def main() -> None:
    analyseur = argparse.ArgumentParser(
        description="Affiche le titre, les liens et un extrait de texte d'une page web."
    )
    analyseur.add_argument("url", help="URL à scraper (http:// ou https://)")
    analyseur.add_argument(
        "--timeout", type=int, default=10, help="délai maximal en secondes (défaut : 10)"
    )
    analyseur.add_argument(
        "--max-liens", type=int, default=20, help="nombre maximal de liens affichés (défaut : 20)"
    )
    args = analyseur.parse_args()

    try:
        resultat = scraper(args.url, args.timeout)
    except (ValueError, HTTPError, URLError, TimeoutError, OSError) as erreur:
        print(f"Erreur lors du scraping : {erreur}", file=sys.stderr)
        raise SystemExit(1) from None

    print(f"URL     : {resultat['url']}")
    print(f"Titre   : {resultat['titre'] or '(aucun)'}")
    print(f"Liens   : {len(resultat['liens'])} trouvé(s)")
    for lien in resultat["liens"][: args.max_liens]:
        print(f"  - {lien}")
    if len(resultat["liens"]) > args.max_liens:
        print(f"  ... et {len(resultat['liens']) - args.max_liens} autre(s)")

    texte = str(resultat["texte"])
    print("Texte   :", texte[:500] + ("..." if len(texte) > 500 else "") or "(vide)")


if __name__ == "__main__":
    main()
