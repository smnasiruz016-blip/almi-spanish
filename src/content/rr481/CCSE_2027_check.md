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

## Live rows that need a correction (UPDATE → owner GREEN; not changed by this round)

The proposed corrections, in original wording, are in src/content/rr481/ccse-2027-live-updates.json. No script of this round runs them.

| Item | Verdict | Why |
|---|---|---|
| cmr2lbntl003hqoasjfcvj848#q1 | WRONG | Stem calls Vitoria-Gasteiz the "capital de la comunidad". Manual p.43, Tabla 4 and note 4: the Basque Country has no declared capital ("No declarada"); only the seat of its institutions is in Vitoria-Gasteiz. The keye… |
| cmr2lbre7003lqoaswecmezn3#q1 | WRONG | Stem calls Valladolid the "capital de la comunidad". Manual p.41, Tabla 4 and note 3: Castilla y León has no official capital ("No hay capital oficial"); the seat of its administrations is Valladolid. Keyed city right… |
| cmr2laoz5002kqoasl1v71rf4#q1 | OUTDATED | Low severity. Key quotes the original wording of art. 15 ("salvo ... leyes penales militares para tiempos de guerra"). Manual p.29 summarises art. 15 as "Se elimina la pena de muerte y se prohíbe la tortura" with no e… |
| rr425-ccse-t4-ccse#t2-2 | OUTDATED | Low severity. Statement keyed True teaches the wartime military exception (original art. 15 text). Manual p.29 presents the death penalty as eliminated with no exception; the item's own WHY admits the exception was re… |
| rr425-ccse-t4-ccse#t5-2 | OUTDATED | WHY says the Registro Civil "expide" the libro de familia (present tense). Manual p.71 describes it in the past tense ("se obtenía") and says that since 1 May 2021 it coexists with the individual electronic record; ma… |
| cmr17n23w001iqoww1hfmsp0m#q1 | COPY-RISK | [INACTIVE row] medium - near-copy of manual question 1046: same stem word for word, same key (1978). |
| cmr17n23w001iqoww1hfmsp0m#q3 | COPY-RISK | [INACTIVE row] high - near-copy of manual question 1011: same stem word for word, options a and b identical in the same slots. |
| cmr17n2zk001jqowwrt3luay5#q2 | COPY-RISK | [INACTIVE row] high - near-copy of manual question 1120: identical stem and identical three options (only "directamente" added). |
| cmr17n2zk001jqowwrt3luay5#q3 | COPY-RISK | [INACTIVE row] high - near-copy of manual question 1027: same question with options 17 and 25 shared. |
| cmr2l8g290001qoas0dcaebe7#q1 | COPY-RISK | high - near-copy of manual question 1011: same stem word for word, options a and b identical in the same slots. |
| cmr2l8gxn0002qoasf0xk1cp4#q1 | COPY-RISK | high - near-copy of manual question 1069: stem near-identical and the same three options in the same order. |
| cmr2l9dr10013qoass5c6vztm#q1 | COPY-RISK | medium - near-copy of manual question 1071: stem close (adds "examina, enmienda"), same key and same first option. |
| cmr2l9wm5001oqoasgewhp489#q1 | COPY-RISK | medium - near-copy of manual question 1046: same stem plus "vigente", same key (1978). |
| cmr2la8an0021qoas0r6yl15m#q1 | COPY-RISK | medium (numeric options) - near-copy of manual question 1112: same question with the same three options (16/18/21). |
| cmr2laco20026qoasuhjlzshj#q1 | COPY-RISK | medium - near-copy of manual question 1111: stem near-identical ("elecciones europeas" for "elecciones al Parlamento Europeo"), same key. |
| cmr2lbikd003bqoas09bqmyze#q1 | COPY-RISK | medium - near-copy of manual question 1027: stem differs by one verb, same key (17). |
| cmr2lbkbi003dqoasi3mo503a#q1 | COPY-RISK | high - near-copy of manual question 3009: same stem word for word, two of three options shared (Málaga, Sevilla). |
| cmr2lboox003iqoaso60etbij#q1 | COPY-RISK | high - near-copy of manual question 3002: same stem and the same three options in the same order. |
| cmr2lbu0g003oqoas8h99r73t#q1 | COPY-RISK | high - near-copy of manual question 3024: same stem word for word and the same three options. |
| cmr2ldl3e005nqoaszduwby7s#q1 | COPY-RISK | medium - near-copy of manual question 1046: same stem plus "que está actualmente vigente", same key (1978). |
| cmr2le00d0064qoas2maytlo6#q1 | COPY-RISK | medium - near-copy of manual question 4026: same question; "Prado" and "Reina Sofía" shared. |
| cmr2le2pk0067qoasyhjw8ui3#q1 | COPY-RISK | medium - near-copy of manual question 4031: same stem word for word, same key (Bilbao). |
| cmr2le4g70069qoasi8lwgctr#q1 | COPY-RISK | medium - near-copy of manual question 4011: same question; "Granada" and "Córdoba" shared. |
| cmr2lffz8007qqoasey1zwwj3#q1 | COPY-RISK | medium - near-copy of manual question 5026: same question; 12 de octubre and 6 de diciembre shared. |
| cmr2lfn8u007yqoas5n042yyr#q1 | COPY-RISK | high - near-copy of manual question 5069: stem near-identical and the same three options (90/120/150 km/h) in the same order. |
| rr425-ccse-t1-ccse#t1-5 | COPY-RISK | high - near-copy of manual question 1011: same stem word for word; "presidente del Gobierno" and "rey" shared. |
| rr425-ccse-t1-ccse#t1-6 | COPY-RISK | medium - near-copy of manual question 1120: stem starts with the manual's exact wording, same key. |
| rr425-ccse-t1-ccse#t3-1 | COPY-RISK | medium - near-copy of manual question 1027: same stem word for word, same key (17). |
| rr425-ccse-t1-ccse#t5-1 | COPY-RISK | high - near-copy of manual question 5052: stem near-identical, options 112 and 911 shared. |
| rr425-ccse-t2-ccse#t1-2 | COPY-RISK | high - near-copy of manual question 1071: stem close and options "Cortes Generales" and "Tribunal de Cuentas" shared. |
| rr425-ccse-t2-ccse#t3-2 | COPY-RISK | high - near-copy of manual question 3003: stem rephrased only slightly and the same three options. |
| rr425-ccse-t2-ccse#t5-3 | COPY-RISK | medium - near-copy of manual question 5031: stem near-identical, same key (tarjeta sanitaria). |
| rr425-ccse-t3-ccse#t1-2 | COPY-RISK | medium - near-copy of manual question 1095: same stem word for word, same key (el rey). |
| rr425-ccse-t3-ccse#t1-5 | COPY-RISK | medium - near-copy of manual question 1064: stem differs by one word ("del país" for "de España"), same key. |
| rr425-ccse-t3-ccse#t1-7 | COPY-RISK | medium - near-copy of manual question 1016: same question; "Senado" and "Congreso de los Diputados" shared. |
| rr425-ccse-t3-ccse#t4-2 | COPY-RISK | medium - near-copy of manual question 4026: same question; "Prado" and "Reina Sofía" shared. |
| rr425-ccse-t4-ccse#t1-9 | COPY-RISK | high - near-copy of manual question 1116: stem near-identical and the same three options (300/350/400). |
| rr425-ccse-t4-ccse#t1-10 | COPY-RISK | high - near-copy of manual question 1107: same question with the same three options (ayuntamiento, diputación, cabildo). |
| rr425-ccse-t4-ccse#t3-1 | COPY-RISK | medium - near-copy of manual question 1097: same stem word for word, same key (50). |
| rr425-ccse-t4-ccse#t5-5 | COPY-RISK | medium (numeric options) - near-copy of manual question 1112: same question with the same three options (16/18/21). |

## Label

The site may say "Updated for the 2027 manual" only when no live item is open as WRONG or OUTDATED (gate rr481 U1 reads the line below).

OPEN WRONG/OUTDATED: 5
