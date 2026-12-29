# PDF Compressor — automated test measurements

Generated: 2026-12-29T14:42:19.524Z

Image re-encoding in this Node run uses sharp as a stand-in for the browser OffscreenCanvas adapter.
Raster page rendering is verified by the browser test suite.

| Case | Original | Target | Output | Reduction | Duration | Pages | Target | Verified | Notes |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- | --- | --- |
| Small text PDF · lossless (target 20 KB) | 2.6 KB | 20.0 KB | 2.6 KB | 0% | 10 ms | 2→2 | Reached | Valid | 0/0 images optimized, 1 pass(es), pass level q0.84; text and vectors untouched |
| Large text PDF · lossless (target 100 KB) | 40.5 KB | 100.0 KB | 40.5 KB | 0% | 37 ms | 30→30 | Reached | Valid | 0/0 images optimized, 1 pass(es), pass level q0.84; text and vectors untouched |
| Scanned PDF · smart (target 100 KB) | 305.2 KB | 100.0 KB | 96.3 KB | 68% | 125 ms | 2→2 | Reached | Valid | 2/2 images optimized, 1 pass(es), pass level q0.58; full-page scan images re-encoded |
| Photo-heavy PDF · smart (target 200 KB) | 417.1 KB | 200.0 KB | 166.3 KB | 60% | 172 ms | 4→4 | Reached | Valid | 4/4 images optimized, 1 pass(es), pass level q0.68; four landscape photo pages |
| Mixed text + image PDF · smart (target 150 KB) | 411.6 KB | 150.0 KB | 124.2 KB | 70% | 258 ms | 3→3 | Reached | Valid | 3/3 images optimized, 2 pass(es), pass level q0.58; text overlay preserved; images re-encoded |
| Unusual page sizes + rotation · selective images only | 259.6 KB | — | 68.3 KB | 74% | 0 ms | 2→2 | Reached | Valid | page sizes, rotations and content streams unchanged |
| Multipage PDF (10 pages) · smart (target 300 KB) | 1.49 MB | 300.0 KB | 222.9 KB | 85% | 649 ms | 10→10 | Reached | Valid | 10/10 images optimized, 2 pass(es), pass level q0.4; ten pages processed in one pass |
| Already-compressed source · first smart pass (target 100 KB) | 305.2 KB | 100.0 KB | 96.3 KB | 68% | 114 ms | 2→2 | Reached | Valid | 2/2 images optimized, 1 pass(es), pass level q0.58; baseline for re-compression check |
| Already-compressed PDF · smart again (target 100 KB) | 96.3 KB | 100.0 KB | 96.3 KB | 0% | 29 ms | 2→2 | Reached | Valid | image optimization skipped; 0/2 images optimized, 1 pass(es), pass level q0.84; must not claim a smaller file when none exists |
| Photo PDF · unrealistic 5 KB target | 417.1 KB | 5.0 KB | 31.8 KB | 92% | 82 ms | 4→4 | Not reached | Valid | 4/4 images optimized, 1 pass(es), pass level q0.34; honest not-reached report expected |
| Noisy-image PDF (3 pages) · smart (target 300 KB) | 756.5 KB | 300.0 KB | 131.7 KB | 83% | 126 ms | 3→3 | Reached | Valid | 1/1 images optimized, 3 pass(es), pass level q0.48; adaptive levels reach the target instead of stopping after two passes |
| Scanned PDF · strict 100 KB target | 305.2 KB | 100.0 KB | 96.3 KB | 68% | 101 ms | 2→2 | Reached | Valid | 2/2 images optimized, 1 pass(es), pass level q0.58; strict target matrix case |
