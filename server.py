#!/usr/bin/env python3
"""Serveur applicatif du Garage Numérique.

Sert les fichiers statiques du jeu et reçoit les logs envoyés par le client
pour les écrire dans les logs Python.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

LOGGER = logging.getLogger("garage_numerique")


class GestionnaireJeu(SimpleHTTPRequestHandler):
    """Handler HTTP : fichiers statiques + endpoint de logs du jeu."""

    def do_POST(self) -> None:  # noqa: N802 (nom imposé par BaseHTTPRequestHandler)
        chemin = urlparse(self.path).path.rstrip("/") or "/"
        if chemin == "/api/log":
            self._gerer_log()
            return
        self._repondre_json(HTTPStatus.NOT_FOUND, {"erreur": "Route inconnue."})

    def _gerer_log(self) -> None:
        longueur = int(self.headers.get("Content-Length", "0") or "0")
        brut = self.rfile.read(longueur) if longueur > 0 else b"{}"
        try:
            payload = json.loads(brut.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._repondre_json(HTTPStatus.BAD_REQUEST, {"erreur": "JSON invalide."})
            return

        if not isinstance(payload, dict):
            self._repondre_json(HTTPStatus.BAD_REQUEST, {"erreur": "Payload invalide."})
            return

        evenement = str(payload.get("event", "evenement_inconnu"))
        niveau = str(payload.get("niveau", "info")).lower()
        details = payload.get("details", {})
        horodatage = payload.get("horodatage")
        jour = payload.get("jour")
        mode = payload.get("mode")

        niveau_log = {
            "debug": logging.DEBUG,
            "info": logging.INFO,
            "warning": logging.WARNING,
            "warn": logging.WARNING,
            "error": logging.ERROR,
        }.get(niveau, logging.INFO)
        LOGGER.log(
            niveau_log,
            "jeu event=%s jour=%s mode=%s horodatage=%s details=%s",
            evenement,
            jour,
            mode,
            horodatage,
            _format_details(details),
        )

        self._repondre_json(HTTPStatus.NO_CONTENT, None)

    def _repondre_json(self, statut: HTTPStatus, payload: dict | None) -> None:
        corps = b"" if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(statut)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(corps)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if corps:
            self.wfile.write(corps)

    def log_message(self, format: str, *args: object) -> None:  # noqa: A003
        LOGGER.info("http %s - %s", self.address_string(), format % args)


def _format_details(details: object) -> str:
    try:
        texte = json.dumps(details, ensure_ascii=False, separators=(",", ":"))
    except (TypeError, ValueError):
        texte = str(details)
    return texte[:4000]


def configurer_logs(niveau: str) -> None:
    logging.basicConfig(
        level=getattr(logging, niveau.upper(), logging.INFO),
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )


def analyser_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Serveur applicatif du Garage Numérique")
    parser.add_argument("--host", default="127.0.0.1", help="Adresse d'écoute (défaut: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8000, help="Port d'écoute (défaut: 8000)")
    parser.add_argument(
        "--repertoire",
        default=os.path.dirname(os.path.abspath(__file__)),
        help="Répertoire des fichiers statiques (défaut: dossier du script)",
    )
    parser.add_argument("--log-level", default="INFO", help="Niveau de log Python (défaut: INFO)")
    return parser.parse_args()


def main() -> None:
    args = analyser_arguments()
    configurer_logs(args.log_level)
    os.chdir(args.repertoire)
    serveur = ThreadingHTTPServer((args.host, args.port), GestionnaireJeu)
    LOGGER.info("serveur démarré sur http://%s:%s (répertoire: %s)", args.host, args.port, args.repertoire)
    try:
        serveur.serve_forever()
    except KeyboardInterrupt:
        LOGGER.info("arrêt demandé")
    finally:
        serveur.server_close()


if __name__ == "__main__":
    main()
