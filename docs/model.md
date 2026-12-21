# What the model learns

## The unit of comparison

One decision concerns two realized second lines against the same fixed lead. The generator enumerates entry, time scaling, diatonic transposition, contour, rhythm and ending. The built-in example has 1,350 recipes. Deduplication leaves 1,054 note patterns, or 620 when its original outer bars are fixed. These counts describe this generator and example.

Features depend on the rendered notes. They include distance from source, density, coverage, synchronized attacks, vertical separation, interval tension, movement, onset delay, overlap, crossings, direction, net ascent, register, leaps and final-note length. They do not include generator labels. The same realization can arise through different transformations.

### Relational features (model `laplace-duet-2`)

Four features describe the second line *against the lead*. They came from arranging corrections where the absolute features could not tell the takes apart.

- **hang**: the share of the lead's pitch moves that arrive while the second line holds a note that is already at least a beat old. It is high for a pedal or a long held note under a moving tune.
- **follow**: the mean direction agreement at the lead's pitch moves. The second line's net motion from just before the move to a beat after it scores +1 for similar motion, −1 for contrary and 0 for oblique. The existing *direction* feature is absolute and cannot see this.
- **late**: the share of second-line attacks that land off the beat and away from a lead attack, while the lead sustains a note at least an eighth old. It describes a change that arrives "between syllables".
- **fast**: the share of second-line notes shorter than an eighth. It is a playing cost, not a judgement.

These are features, not rules. The posterior decides their sign per study. In the seed corrections, one passage preferred the line that follows the descent, and another preferred a broader descant that follows less and holds more. Features are recomputed from notes when a study opens, so v0.2 studies written under `laplace-duet-1` (15 features) open under the 19-feature model. Their votes are refitted with the added dimensions. The study format version stays 2.

## Bayesian comparison model

For paired features x and y, let d = x − y. The model uses P(x wins) = sigmoid(wᵀd). We fit the posterior mode under a unit Gaussian prior on w, using each explicit comparison once. The Laplace approximation has precision H = I + Σ p(1 − p) ddᵀ, evaluated at that mode. For a prospective question, the variance of its log odds is dᵀH⁻¹d. Cholesky solves avoid forming the inverse.

The exploration bonus is ½ log(1 + p(1 − p) dᵀH⁻¹d). This local curvature approximation measures how much a single answer could reduce uncertainty about the weights. It is a proxy for expected information gain. It does not claim that a user can always discern a difference or that the posterior is calibrated to any specific musician.

The ranking blends estimated preference, this bonus, a fixed music heuristic and a bonus for visiting new parts of the density-by-distance grid. Close edits also penalize large changes in feature space. The weights on these terms are provisional. A skip, lock, export, import or save does not become a vote. Undo removes active observations. A study file retains a separate event log for inspection.

## Where inverse reinforcement learning could help

For taste shared across pieces, first test hierarchical Bayesian pooling. Give each project its own deviation from a partially shared context mean. A congregational verse and an instrumental break can have opposite requirements. Avoid copying the last posterior indiscriminately into the next piece.

Use inverse reinforcement learning for a different question. Which sequence of arranging moves serves a longer musical objective? For example, a cello line can become less interesting for two bars to make room for a violin entrance. Model the current score, musical role, locked regions and available actions. Preserve intermediate edits and their actual alternatives. A finished MIDI file alone does not specify the editing path. A deadline, a limited rehearsal or a missing player can explain an edit without revealing stable taste.

This release records original and revised excerpts, explicit comparisons and locks. It does not observe the intermediate edits in an external DAW. Do not treat a revision and the vote for it as two independent positive observations. Before implementing trajectory inference, add opt-in logging of intermediate score states, declared constraints, candidate sets and final acceptance. Distinguish the musical sequence from the sequence of UI clicks.

## First evaluation

Compare the current acquisition strategy with a diversity-matched random challenger under the same audition budget. Randomize condition order across comparable passages. Count distinct ideas retained after a next-day blind re-listen per minute of active listening. Also measure rejected pairs, time to the first keeper and held-out preference log loss. Split held-out data by piece to avoid treating adjacent variants as independent tests. Compare the project-only model with the pooled model before increasing complexity. No user benefit has been measured yet.
