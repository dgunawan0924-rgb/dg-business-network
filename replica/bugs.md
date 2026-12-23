# QA findings

- Z77-01 · At 390 px the results track grew to fit its comparison table. Contained intrinsic grid sizing in the results track and left horizontal scrolling within table wrappers.
- Z77-02 · An all-flat input can produce an empty training set. The model now falls back to the neutral prior and reports empty directional metrics. Covered by a regression test.
