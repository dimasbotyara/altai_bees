import unittest
from unittest.mock import patch

from app import DEFINITIONS, app


class DefinitionApiTests(unittest.TestCase):
    def setUp(self):
        app.config["TESTING"] = True
        self.client = app.test_client()

    def test_index_renders(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, 200)
        self.assertIn("Алтай. Пчёлы. Мёд".encode(), response.data)

    def test_known_words_return_a_definition(self):
        for word in DEFINITIONS:
            with self.subTest(word=word):
                response = self.client.get(f"/api/definition/{word.upper()}")

                self.assertEqual(response.status_code, 200)
                definition = response.get_json()
                self.assertIsInstance(definition["title"], str)
                self.assertIsInstance(definition["text"], str)
                self.assertIsInstance(definition["emoji"], str)

    def test_unknown_word_returns_json_404(self):
        response = self.client.get("/api/definition/несуществующее")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.get_json(), {"error": "Слово не найдено"})

    def test_word_with_no_variants_returns_json_404(self):
        with patch.dict(DEFINITIONS, {"пусто": []}):
            response = self.client.get("/api/definition/пусто")

        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.get_json(), {"error": "Слово не найдено"})


if __name__ == "__main__":
    unittest.main()
