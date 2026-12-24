# How the Light voices were made

The phone engine, Phonon 31M, is used unchanged. Only the small "voice" files (`model/maverick.bin` and so on) are ours.

1. The app's Studio voices read the 70 sentences in `lines.py`.
2. Phonon's own sound encoder is not public, so we trained one: `mkpairs.py`, `mkfeat.py`, `trenc.py`, `trenc2.py`. It uses Kyutai's Mimi (CC BY 4.0) to listen.
3. `learn.py` finds the voice file that makes Phonon speak those sentences the same way. The engine itself is frozen.
4. `blend.py` mixes the result with a voice from Gradium's free catalogue (Apache-2.0), which keeps the words clear: Maverick with Preston, Savannah with Harper, Rupert with Reuben, Jeet with Rahul and Ananya with Neha, half and half, and 40% Imogen with 60% Maeve.
5. `strict.py` makes the test sentences used to count wrong words.
