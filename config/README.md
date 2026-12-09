# config/ — tu reparto, solo para ti

`config/allocation.json` es opcional y **no existe por defecto**. Si lo creas, guarda solo porcentajes: ni importes, ni cuentas, ni nombres.

```json
{"tranches": 4, "split": {"defensive": 25, "core": 25, "bonds": 25, "tactical": 25}}
```

(Ejemplo de formato, no una recomendación.)

- `tranches`: en cuántos tramos iguales despliegas cada bloque (de 1 a 20).
- `split`: qué parte del cash va a cada bloque; los cuatro suman 100.
  - `defensive`: baja correlación, rentas y defensivos (luz 5).
  - `core`: renta variable global (luces 1 y 2).
  - `bonds`: bonos de duración media (luz 3).
  - `tactical`: IA y semiconductores (luz 4).

**Quién lo lee:** solo `tools/tranches.py`, que imprime en la terminal qué tramo desbloquea cada luz verde esta semana. La página, el export y el job diario no lo leen nunca, y una prueba (`tools/tests/test_tranches.py`) lo comprueba. Es aritmética sobre tus propias reglas, no asesoramiento de inversión.

**No se sube a GitHub:** `.gitignore` lo excluye, así que se queda en el ordenador donde lo crees.
