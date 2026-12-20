# CCSE items checked against the CCSE 2027 manual (RR-481)

- Source: Instituto Cervantes, *Manual de preparación de la prueba CCSE 2027* (© Instituto Cervantes 2027), downloaded from cervantes.org on 20 Dec 2026 and kept OUT of this repository. It applies from the January 2027 session. Its pool: 300 questions (Tarea 1: 120, Tarea 2: 36, Tarea 3: 24, Tarea 4: 36, Tarea 5: 84).
- Checked on: 2026-12-20. Every live CCSE question (321 in the bank rows, 125 in the five whole tests) and the 60 items of the 2026-12 pack, by hand against the manual's sections; copy risk by script (stem similarity + identical options against all 300 manual questions), judged by hand.
- No manual question is reproduced here; ids and short reasons only.

## Counts

| Source | Items | OK | NOT-IN-MANUAL | COPY-RISK | OUTDATED | WRONG |
|---|---|---|---|---|---|---|
| LIVE-BANK | 321 | 214 | 84 | 20 | 1 | 2 |
| LIVE-TEST | 125 | 88 | 20 | 15 | 2 | 0 |
| PACK | 60 | 42 | 5 | 13 | 0 | 0 |

NOT-IN-MANUAL is not an error: the fact is true but the manual does not state it.

## The 2026-12 pack (this round's new rows)

- No pack key is wrong or outdated.
- 13 pack items were too close to a manual question. Those the near-duplicate rule already skips (they repeat a live question): CCSE-N04, CCSE-N06, CCSE-N12, CCSE-N19, CCSE-N20, CCSE-N21, CCSE-N39, CCSE-N44. Those that would be created were rewritten in original wording before any audio was made (src/content/rr481/ccse-2027-fixes.json): CCSE-N13, CCSE-N26, CCSE-N28, CCSE-N43, CCSE-N52.
- Tarea labels corrected to the manual's tareas: CCSE-N46 → T4, CCSE-N47 → T4, CCSE-N59 → T4.
- Every new CCSE row says it is a practice question, not an official one, and carries referenceYear 2027.

## Live rows that needed a correction

Round 1 proposed corrections in src/content/rr481/ccse-2027-live-updates.json. RR-481b (owner GREEN, 20 Dec 2026) applied corrections to the live rows (one transaction per part, every row read back) and put the same text into the seeds and the whole-test builder. src/content/rr481b/ccse-live-corrections.json is the text that is live now: same fact and same key meaning, re-worded where a round-1 proposal was still close to a manual question or changed the topic of its row. WRONG and OUTDATED facts were confirmed against an official source (BOE; URL and date in that file). Every new text was scored by script against all 300 manual questions: stem similarity at most 0.65 (the old texts reached 1.0), at most one option shared with any manual question, no shared run of more than 4 words.

Corrected live: 40 of 40 (WRONG/OUTDATED 5, COPY-RISK 35).

| Item | Verdict | Why |
|---|---|---|
| cmr2lbntl003hqoasjfcvj848#q1 | WRONG → corrected | Stem calls Vitoria-Gasteiz the "capital de la comunidad". Manual p.43, Tabla 4 and note 4: the Basque Country has no declared capital ("No declarada"); only the seat of its institutions is in Vitoria-Gasteiz. The keye… |
| cmr2lbre7003lqoaswecmezn3#q1 | WRONG → corrected | Stem calls Valladolid the "capital de la comunidad". Manual p.41, Tabla 4 and note 3: Castilla y León has no official capital ("No hay capital oficial"); the seat of its administrations is Valladolid. Keyed city right… |
| cmr2laoz5002kqoasl1v71rf4#q1 | OUTDATED → corrected | Low severity. Key quotes the original wording of art. 15 ("salvo ... leyes penales militares para tiempos de guerra"). Manual p.29 summarises art. 15 as "Se elimina la pena de muerte y se prohíbe la tortura" with no e… |
| rr425-ccse-t4-ccse#t2-2 | OUTDATED → corrected | Low severity. Statement keyed True teaches the wartime military exception (original art. 15 text). Manual p.29 presents the death penalty as eliminated with no exception; the item's own WHY admits the exception was re… |
| rr425-ccse-t4-ccse#t5-2 | OUTDATED → corrected | WHY says the Registro Civil "expide" the libro de familia (present tense). Manual p.71 describes it in the past tense ("se obtenía") and says that since 1 May 2021 it coexists with the individual electronic record; ma… |
| cmr17n23w001iqoww1hfmsp0m#q1 | COPY-RISK → corrected | [INACTIVE row] medium - near-copy of manual question 1046: same stem word for word, same key (1978). |
| cmr17n23w001iqoww1hfmsp0m#q3 | COPY-RISK → corrected | [INACTIVE row] high - near-copy of manual question 1011: same stem word for word, options a and b identical in the same slots. |
| cmr17n2zk001jqowwrt3luay5#q2 | COPY-RISK → corrected | [INACTIVE row] high - near-copy of manual question 1120: identical stem and identical three options (only "directamente" added). |
| cmr17n2zk001jqowwrt3luay5#q3 | COPY-RISK → corrected | [INACTIVE row] high - near-copy of manual question 1027: same question with options 17 and 25 shared. |
| cmr2l8g290001qoas0dcaebe7#q1 | COPY-RISK → corrected | high - near-copy of manual question 1011: same stem word for word, options a and b identical in the same slots. |
| cmr2l8gxn0002qoasf0xk1cp4#q1 | COPY-RISK → corrected | high - near-copy of manual question 1069: stem near-identical and the same three options in the same order. |
| cmr2l9dr10013qoass5c6vztm#q1 | COPY-RISK → corrected | medium - near-copy of manual question 1071: stem close (adds "examina, enmienda"), same key and same first option. |
| cmr2l9wm5001oqoasgewhp489#q1 | COPY-RISK → corrected | medium - near-copy of manual question 1046: same stem plus "vigente", same key (1978). |
| cmr2la8an0021qoas0r6yl15m#q1 | COPY-RISK → corrected | medium (numeric options) - near-copy of manual question 1112: same question with the same three options (16/18/21). |
| cmr2laco20026qoasuhjlzshj#q1 | COPY-RISK → corrected | medium - near-copy of manual question 1111: stem near-identical ("elecciones europeas" for "elecciones al Parlamento Europeo"), same key. |
| cmr2lbikd003bqoas09bqmyze#q1 | COPY-RISK → corrected | medium - near-copy of manual question 1027: stem differs by one verb, same key (17). |
| cmr2lbkbi003dqoasi3mo503a#q1 | COPY-RISK → corrected | high - near-copy of manual question 3009: same stem word for word, two of three options shared (Málaga, Sevilla). |
| cmr2lboox003iqoaso60etbij#q1 | COPY-RISK → corrected | high - near-copy of manual question 3002: same stem and the same three options in the same order. |
| cmr2lbu0g003oqoas8h99r73t#q1 | COPY-RISK → corrected | high - near-copy of manual question 3024: same stem word for word and the same three options. |
| cmr2ldl3e005nqoaszduwby7s#q1 | COPY-RISK → corrected | medium - near-copy of manual question 1046: same stem plus "que está actualmente vigente", same key (1978). |
| cmr2le00d0064qoas2maytlo6#q1 | COPY-RISK → corrected | medium - near-copy of manual question 4026: same question; "Prado" and "Reina Sofía" shared. |
| cmr2le2pk0067qoasyhjw8ui3#q1 | COPY-RISK → corrected | medium - near-copy of manual question 4031: same stem word for word, same key (Bilbao). |
| cmr2le4g70069qoasi8lwgctr#q1 | COPY-RISK → corrected | medium - near-copy of manual question 4011: same question; "Granada" and "Córdoba" shared. |
| cmr2lffz8007qqoasey1zwwj3#q1 | COPY-RISK → corrected | medium - near-copy of manual question 5026: same question; 12 de octubre and 6 de diciembre shared. |
| cmr2lfn8u007yqoas5n042yyr#q1 | COPY-RISK → corrected | high - near-copy of manual question 5069: stem near-identical and the same three options (90/120/150 km/h) in the same order. |
| rr425-ccse-t1-ccse#t1-5 | COPY-RISK → corrected | high - near-copy of manual question 1011: same stem word for word; "presidente del Gobierno" and "rey" shared. |
| rr425-ccse-t1-ccse#t1-6 | COPY-RISK → corrected | medium - near-copy of manual question 1120: stem starts with the manual's exact wording, same key. |
| rr425-ccse-t1-ccse#t3-1 | COPY-RISK → corrected | medium - near-copy of manual question 1027: same stem word for word, same key (17). |
| rr425-ccse-t1-ccse#t5-1 | COPY-RISK → corrected | high - near-copy of manual question 5052: stem near-identical, options 112 and 911 shared. |
| rr425-ccse-t2-ccse#t1-2 | COPY-RISK → corrected | high - near-copy of manual question 1071: stem close and options "Cortes Generales" and "Tribunal de Cuentas" shared. |
| rr425-ccse-t2-ccse#t3-2 | COPY-RISK → corrected | high - near-copy of manual question 3003: stem rephrased only slightly and the same three options. |
| rr425-ccse-t2-ccse#t5-3 | COPY-RISK → corrected | medium - near-copy of manual question 5031: stem near-identical, same key (tarjeta sanitaria). |
| rr425-ccse-t3-ccse#t1-2 | COPY-RISK → corrected | medium - near-copy of manual question 1095: same stem word for word, same key (el rey). |
| rr425-ccse-t3-ccse#t1-5 | COPY-RISK → corrected | medium - near-copy of manual question 1064: stem differs by one word ("del país" for "de España"), same key. |
| rr425-ccse-t3-ccse#t1-7 | COPY-RISK → corrected | medium - near-copy of manual question 1016: same question; "Senado" and "Congreso de los Diputados" shared. |
| rr425-ccse-t3-ccse#t4-2 | COPY-RISK → corrected | medium - near-copy of manual question 4026: same question; "Prado" and "Reina Sofía" shared. |
| rr425-ccse-t4-ccse#t1-9 | COPY-RISK → corrected | high - near-copy of manual question 1116: stem near-identical and the same three options (300/350/400). |
| rr425-ccse-t4-ccse#t1-10 | COPY-RISK → corrected | high - near-copy of manual question 1107: same question with the same three options (ayuntamiento, diputación, cabildo). |
| rr425-ccse-t4-ccse#t3-1 | COPY-RISK → corrected | medium - near-copy of manual question 1097: same stem word for word, same key (50). |
| rr425-ccse-t4-ccse#t5-5 | COPY-RISK → corrected | medium (numeric options) - near-copy of manual question 1112: same question with the same three options (16/18/21). |

## Date-sensitive items (reviewed 20 Dec 2026)

- Princess Leonor as heir (cmr2l8kf80006qoasovxi3jkr#q1): still true. She swore the Constitution as heir to the Crown on 31 Oct 2023 (https://www.congreso.es/es/cem/xvleg-juramento-princesa, found 20 Dec 2026). Not changed.
- Recycling colours (cmr2lfchk007mqoasfuhlzg2d, cmr2lfdd8007nqoasq8bw2fwv, cmr2lfe8m007oqoasxhyy9b8j, cmr2lff3v007pqoastkczt33z, cmr2lg3wk008hqoasehidecgj batteries, rr425-ccse-t3-ccse#t5-5): yellow lid packaging (plastic, cans, cartons), blue paper and card, green glass, brown lid organic, batteries to a punto limpio, as in the Ayuntamiento de Valladolid separation guide (https://www.valladolid.es/en/ayuntamiento/catalogo-publicaciones/guia-separacion-residuos.files/861905-Guia-para-la-separaci%C3%B3n-de-residuos%20Rev.pdf, read 20 Dec 2026). Colours can vary by municipality. Not changed.
- cmr2l8rn8000eqoas3000kp7x#q1: made time-proof. Real Decreto 806/2026, de 5 de octubre, de disolución del Congreso y del Senado y de convocatoria de elecciones (general election 29 Nov 2026; new Cortes meet 23 Dec 2026), https://www.boe.es/diario_boe/txt.php?id=BOE-A-2026-20742 (BOE 6 Oct 2026), read 2026-12-20. A new investiture follows, so 'who is the prime minister now' can change during the 2027 sessions; the question now asks a fixed fact (2018 motion of censure).
- cmr2l8w0v000jqoasnlybwmxn#q1: made time-proof. La Moncloa, referencias del Consejo de Ministros: dated pages 20251223, 20260127, 20260203, 20260210, 20260217, 20260310, 20260421, 20260721, 20261117, 20261124 (all Tuesdays), e.g. https://www.lamoncloa.gob.es/consejodeministros/referencias/Paginas/2026/20261124-referencia-rueda-de-consejo-ministros.aspx, found 2026-12-20 (the site does not answer from this network; dates read from the page addresses). Real Decreto 806/2026 (BOE-A-2026-20742): a new Government forms after 23 Dec 2026 and may choose another day.

## Label

The site may say "Updated for the 2027 manual" only when no live item is open as WRONG or OUTDATED (gate rr481 U1 reads the line below).

OPEN WRONG/OUTDATED: 0
OPEN COPY-RISK: 0
