# Roadmap: `request2.ts`

Lekki wrapper na `fetch`, który zastępuje stary `src/utils/request.ts`.

## Decyzje

- Nowy plik `src/utils/request2.ts`. Stary `request.ts` zostaje usunięty (razem z eksportem w `src/index.ts`).
- `playground/new-api.ts` to brudnopis i też zostaje usunięty.
- Eksportujemy tylko `createClient(config)`. Brak domyślnej instancji `http`. Każdy klient ma własną kolejkę żądań i cache.
- Brak debounce. Użytkownik implementuje go sam.
- Zero zależności, tylko `fetch` i `AbortController`.
- Każdy błąd to odrzucona obietnica. Żadnych synchronicznych `throw` z funkcji zwracającej `Promise`.

## Proponowane API

```ts
// Lista metod do utworzenia, a ostatni argument to zawsze (opcjonalna) konfiguracja.
const { get, post, request, abort, clearCache } = createClient("get", "post", {
  baseURL,
  headers,
  parser,
  processor,
  timeout,
  cacheMaxSize,
});

// Bez metod: minimalne API (request, abort, clearCache).
const { request } = createClient({ baseURL });

get<T>(url, opts?)             // skrót dla dowolnej wymienionej metody (get, post, put, patch, delete, ...)
request<T>(method, url, opts?)
abort(key | RegExp)
clearCache(key | RegExp | undefined)
```

Opcje pojedynczego żądania: `parser`, `processor`, `headers`, `json`, `body`, `signal`, `timeout`, `key`, `concurrency`, `cacheRequest`, `cacheTTL`, `cacheKey`, `fallback`.

## Zakres funkcji

1. **Typy i błędy**
   - `HttpError extends Error` z polami `status`, `statusText`, `response`, `data` (sparsowane body błędu).
   - `TimeoutError` i `IgnoredError`. `AbortError` zostaje natywny.
   - `fallback(error)` obsługuje błędy HTTP i sieciowe. Może zwrócić wartość zastępczą albo rzucić dalej.

2. **Nagłówki**
   - Normalizacja przez `Headers` (obiekt, tablica albo `Headers`).
   - Scalanie w kolejności client → request. `undefined` albo `null` usuwa nagłówek.
   - Zostaje wersja funkcyjna `(prev: Headers) => HeadersInit`.
   - Opcja `json` ustawia `Content-Type` i serializuje body. `FormData` nie dostaje ręcznego `Content-Type`.

3. **`parser` i `processor`**
   - Domyślny parser: `json` i `+json`, `text/*`, blob, a `204` i pusty body dają `null`. Nieznany typ trafia do blob. Bez `console.warn`.
   - Parser służy też do body błędu (`HttpError.data`). Jeśli parsowanie się nie uda, `data` jest `undefined`.
   - Processory z klienta i z żądania łączą się w łańcuch: client → request.
   - Typowanie wyprowadza wynik z processora.

4. **Cache** (osobne, płaskie opcje)
   - `cacheRequest: true` włącza cache dla żądania. Nazwa nie koliduje z natywnym `RequestInit.cache`, który zostaje przekazywany do `fetch`.
   - `cacheTTL: 60000` to czas życia wpisu w ms.
   - `cacheKey: "someKey"` to własny klucz. Bez niego klucz powstaje z metody, znormalizowanego URL-a (razem z query string) i hasha body. Do klucza domyślnego wchodzi też wartość nagłówka `Authorization`, żeby cache nie wyciekał między użytkownikami.
   - Domyślnie cache działa tylko dla `GET`. Dla innych metod wymagany jest jawny `cacheKey`.
   - `Map` z limitem `cacheMaxSize` na poziomie klienta (LRU, domyślnie 100).
   - Cache przechowuje wynik po `processor`. Parser i processor nie wchodzą do klucza domyślnego (funkcji nie da się porównać), więc dla tego samego URL-a z różnymi processorami trzeba podać `cacheKey`. Wartości z cache to współdzielone referencje, bez klonowania.
   - Błędy nie są cache'owane.
   - `clearCache` unieważnia też żądania w locie, więc stare żądanie nie odtworzy cache.

5. **Przerywanie**
   - Każde żądanie ma własny `AbortController`. `signal` użytkownika odrzuca tylko jego wołającego, a żądanie sieciowe jest przerywane, gdy odejdzie ostatni subskrybent.
   - `abort(key | RegExp)`.
   - `timeout` przerywa z `TimeoutError`.
   - Wpis w kolejce jest usuwany tylko wtedy, gdy nadal należy do tego samego żądania. To naprawia wycieki i race z `request.ts`.
   - Klucz żądania (opcja `key`) domyślnie składa się z metody, znormalizowanego URL-a, body i nagłówka `Authorization`. Body inne niż string i `URLSearchParams` (np. `FormData`) wymaga jawnego `key`. Krok 3 (cache) używa tej samej funkcji klucza.
   - Żądanie `share` współdzieli parser i processor pierwszego wołającego. `fallback` jest stosowany osobno dla każdego wołającego i nie obejmuje `AbortError` ani `IgnoredError`.

6. **`concurrency`** (zachowanie przy żądaniu o tym samym kluczu, gdy poprzednie trwa)
   - `share` (domyślny dla `GET` i `HEAD`): wszyscy dostają ten sam `Promise`. Przerwanie jednego wołającego nie zabija pozostałych (licznik subskrybentów).
   - `parallel` (domyślny dla pozostałych metod): osobne żądania, klucz nie jest śledzony, więc `abort(key)` ich nie dosięgnie. Można je przerwać własnym `signal`.
   - `latest`: nowe żądanie przerywa poprzednie. Poprzedni wołający dostaje `AbortError`. Do wyszukiwarek, filtrów i paginacji. Wymaga wspólnego `key`. Nie używać dla operacji zmieniających dane.
   - `ignore`: gdy poprzednie trwa, nowe wywołanie jest odrzucane od razu z `IgnoredError`, bez żądania sieciowego. Ochrona przed podwójnym kliknięciem.

7. **Serializatory** w osobnym pliku `serializers.ts` (`objectToUrlString`, `objectToDataForm`)
   - Samodzielne helpery, nie opcje `request`. Brak opcji `query` i `form`: wystarczy `get(url + "?" + objectToUrlString({...}))` oraz `post(url, { body: objectToDataForm({...}) })`. Płaskie parametry można zbudować natywnym `URLSearchParams`.
   - `objectToUrlString` zwraca string bez początkowego `?`.
   - Naprawione: `0`, `false`, `null`, pusta tablica i kodowanie kluczy.
   - `request2` tylko usuwa ręczny `Content-Type`, gdy `body` jest `FormData` (przeglądarka dodaje boundary).

## Kolejność wdrożenia

1. Typy, `HttpError`, nagłówki, `parser` i `processor`, rdzeń `request`.
2. Przerywanie, `timeout`, kolejka żądań w locie i `concurrency`.
3. Cache (`cacheRequest`, `cacheTTL`, `cacheKey`, `cacheMaxSize`, `clearCache`).
4. Serializatory jako samodzielne helpery (`objectToUrlString`, `objectToDataForm`) oraz `json` i `FormData` w `body`.
5. Testy, dokumentacja i sprzątanie.
   - Strona testowa w `/tests/` z mockiem `fetch`.
   - Dokumentacja w nagłówku pliku.
   - Podmiana eksportu w `src/index.ts` na `request2`.
   - Usunięcie `src/utils/request.ts` i `playground/new-api.ts`.
   - Aktualizacja `README.md` i `docs/`, jeśli opisują stary `request`.

Status: wszystkie kroki wykonane. Plik zostaje pod nazwą `request2.ts`.

## Znane błędy `request.ts`, których nowa wersja unika

- `deduplicate` działało tylko razem z `cacheRequest`.
- Wpis w kolejce nie był czyszczony po błędzie sieciowym, co przy cache blokowało identyczne żądania na stałe.
- Race przy usuwaniu wpisu z kolejki, bo brakowało sprawdzenia tożsamości.
- `.then(Promise.reject)` bez bindowania rzucało `TypeError`.
- `abortRequest` i `request` liczyły hash inaczej.
- Klucz cache nie uwzględniał body, nagłówków ani processora.
- Własny `signal` użytkownika był nadpisywany.
- Parser rozpoznawał tylko dokładnie `application/json`.
- Błąd HTTP rzucał surowe body bez statusu.
