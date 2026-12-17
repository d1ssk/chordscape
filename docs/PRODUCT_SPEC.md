# Chordscape — 全体像・機能仕様・実装設計

仮題：**Chordscape**。副題案：Explore chords, progressions, and modulation.

この文書は合意した構想を実装可能な仕様へ整理したもの。技術構成、初期値、細かな操作規則は開発を進めるための提案デフォルトであり、ユーザーから変更指定があればそちらを優先する。first commitの範囲はFIRST_COMMIT.mdに従う。

## 1. 目的と基本体験

コード進行を触って遊びながら、耳と理論を対応づけるブラウザ上の楽器兼学習環境を作る。中心となる状態は「現在の調」「現在の和音」「直前までの進行」。

**押す → 鳴る → 音の構成と文脈が見える → 次を試す** という流れを最優先する。

常に対応づける情報：

- コード名、調に対するローマ数字、和声機能の候補。
- 構成音と音程、実際のoctave配置、bass。
- 鍵盤、進行timeline、五度圏、実際の音。

Theory、Playground、Earを別アプリにしない。同じ和音・進行・再生系を共有し、表示と学習方法を切り替える。

### 前提

- GitHubでCodexを使って開発し、GitHub Pagesで静的公開。
- アカウント、server、外部LLM、API keyは不要。生成はrule basedでブラウザ内完結。
- 12平均律、A4=440 Hz。最初の拍子は4/4、tempoは40–200 BPM、初期90。
- 日本語を初期表示にし、英語切替も提供。音楽記号と音名は共通データから表示。
- 初期はdesktop中心だがmobileでもコード演奏と停止ができる。
- 五線譜、MIDI入出力、録音書出し、PWA、共同編集、微分音は初期範囲外。

## 2. 画面と操作原則

### メイン画面：ホーム（Playground）

全ページの左上にChordscapeと既存ロゴを表示し、ホーム以外はPCではその横、モバイルではその下に現在のページ名を表示。モバイルはホームでもページ名の行を確保し、全ページでChordscapeの位置を揃える。タイトル群と右側の操作群を左右に配置し、クレジットはボタンの上に小さく表示する。狭い幅で収まらないページ名は省略表示する。下部ナビゲーションの演奏画面の名称は「ホーム」。右上に言語切替・音色・設定を並べ、その上に著作者サイトへリンクする小さな「© Daichi Sasaki」を表示する。言語は設定画面へ移動せず全ページで切り替えられる。PCの最大幅を共通にする。演奏画面は進行編集を主旨とし、「選択イベントの編集」は折りたたまず常時表示する。

上部にKey / mode、BPM、Play / Pause / Stop、Record、Loop、音量。コード選択・試聴・再生の最初のユーザー操作で音声を開始し、音源の準備後にその操作を実行する。独立した「音声を開始」は任意の事前準備とし、操作の前提にしない。詳細操作を開いてもStopは常に到達可能にする。準備待ちの操作は停止・編集・画面移動・非表示で取り消す。

中央にdiatonic chordパレット。各ボタンにコード名とローマ数字を表示。三和音と七の和音を2行で同時表示し、モバイルでも各行7個の横並びを保つ。詳しい機能表示は選択和音の解説で示す。現在鳴っているものと次に予約されたものは別表示。

その下にOutside keyの折りたたみ、さらにprogression timeline。下段またはサイドパネルをKeyboard / Chord details / Library / Circle / Melody / Listenで切り替える。

色はTonic、Predominant、Dominant、Outsideの補助表現とし、ラベルや形でも識別する。機能が曖昧なコードを強制的に一色へ断定分類しない。

### 和声空間：Harmonic Space

演奏・記録から独立した探索画面。既存の42ノードの位置関係を維持し、12 major keysへ和音を移調する。初期はC major / Free。直近6回の履歴を灰色の背景、最大6個の次候補を種類別の色付き枠で重ねて表示する。Free / Pop / Jazz / Classicalは候補の重みを変更し、履歴や現在の配置を保持する。

発音は直前の配置と上位の次候補を考慮するautomatic voice leadingを使う。調変更では発音・待機を止め、探索文脈を消し、styleのみ保持。探索履歴は保存せず、演奏画面のsessionは変更しない。edge・trail・minor key・tritone substitution専用UI等は対象外。構造・推薦規則・検証範囲は [HARMONIC_SPACE.md](HARMONIC_SPACE.md) を参照。

提案元は「提案なし」「ルールベース」「Transformer」を選択でき、初期値はTransformer。公開版Transformerはpop・jazz専用の48文脈モデルをWeb Workerでブラウザ内推論する。Transformer選択中はClassicalを無効にする。通常画面には確率・順位を表示せず、開閉できる説明にモデル構成と教師データの出自を示す。ローカル試験ページは複数run比較にPython APIを使う。

### 生成ページ

「生成」にコード生成と旋律生成をまとめる。入力済みまたは生成済みの進行がある場合だけ旋律生成を有効にし、進行がない場合は入力・コード生成への案内を表示する。既存のLive演奏とTimeline演奏は維持。旧 `#melody` は生成ページとして開く。

### 初回体験

C major、triads、90 BPM、手動（最初は基本形、編集後の配置を保持）、melody off、speech off、Record onをデフォルトとする。Cを押すだけで音声の準備と発音を行い、C / I / C–E–Gが表示され、timelineへ追加される。説明を読まずに遊べること。

### 演奏・記録・編集の区別

- 停止中にパレットを押す：即時に鳴る。Record onなら1イベント追加、offなら試聴のみ。
- timelineのイベントをクリック：選択・試聴し、重複追加しない。
- timelineには選択・削除・複製・並べ替え・長さ変更を提供。dragに加え移動ボタン等も用意する。
- 初期durationは4 beats。停止中の記録はクリック間の実時間を採用せず設定durationを採用する。
- Loop再生中の編集は次の周回へ反映する。予約済み音を中途半端に書き換えない。
- P1のtimeline再生中はパレットを追加演奏させず、停止して編集する導線を示す。P4で独立したLiveモードを導入する。
- Pauseは予約とvoiceをreleaseしてbeat位置を保持。Resumeは保持位置で有効なコードを再発音し残り時間を再生。Stopは先頭に戻し、即時停止のため短いreleaseのみ許容。

## 3. 調とdiatonic chords（P1）

長調と自然短音階を選択可能にする。C majorのtriadsはC / Dm / Em / F / G / Am / B°、seventhsはCM7 / Dm7 / Em7 / FM7 / G7 / Am7 / Bm7♭5。

A natural minorのtriadsはAm / B° / C / Dm / Em / F / G。短調でのE / E7 / G♯°は和声的短音階に由来する追加候補として区別する。最初から自然短音階のdiatonic表にE7を混在させない。

- 音名は調に沿って綴る。F majorはB♭、F♯ majorにはE♯がある。表示をすべてsharpに統一しない。
- pitch classが同じでもC♯とD♭の綴りは保持する。
- コード名とローマ数字の表示はmajをM、dimを°に統一する（CM7、Cm(M7)、B°、C°7）。保存用quality IDと音声素材のIDは既存のまま維持する。
- major/minorの一般的な調号をサポートし、異名同音の調は表示選択で切替可能。五度圏の12スロットに全綴りを詰め込まない。
- 三和音と七の和音のどちらの行からも演奏・記録できる。五度圏の比較に使う和音種は五度圏画面内で選び、記録済み進行は変更しない。
- 調の切替は次に選ぶコードと表示文脈を変更し、既存イベントの音高は保持する。
- 「進行全体を移調」は別操作。全イベントとkey changesを同じ半音差で移し、綴りを再計算する。元の相対的な転調関係を保つ。

短調のdegree表記は主音からのmajor基準を既定とし、A minorでは i / ii° / ♭III / iv / v / ♭VI / ♭VII。設定やヘルプで慣習を説明する。流儀を混ぜず、内部のdegreeとalterationから描画する。

受入例：F majorでB♭を表示し、A minorのvはEm。E7を選ぶとV7としての短調の導音利用が説明される。

## 4. Outside keyと和声分析（P1、拡張P2）

「調外」を禁止や誤りと扱わず、利用目的を探せるパレットにする。

既定パレットはカテゴリ見出しを付けず、以下の順に表示する。他の調では根音の度数と綴りを保って移調する。D♭/F相当の転回プリセットは含めない。

- C major：A7、B7、C7、D7、E7、F♯7、C♯°7、D♯°7、F♯°7、G♯°7、Cm、E♭、Fm、Gm、A♭、B♭、Fm7、A♭M7、B♭7、D♭7、E♭7、A♭7、F7、D♭、Caug、Gaug、Am(M7)。
- C natural minor：G、G7、B°、B°7、Cm(M7)、E♭aug、E♭M7♯5、Dm7、F、F7、Am7♭5、Bm7♭5、C、CM7、Dm、Em、Em7、A、Am、Am7、C7、D7、E♭7、F7、A7、D♭、A♭7。F7の2か所の表示は意図的に保持する。

既定候補に加え、「＋ 追加」から根音と33種類のqualityを選んで任意の和音を登録できる。追加分は個別に削除可能。追加分と既定候補の同じ綴り・qualityの重複表示を防ぎ、調を変えても登録したコード名を保持する。追加分はこのブラウザのlocalStorageへ即時保存し、進行のJSONとは独立させる。保存不可でも画面内では使用でき、警告を表示する。

| 種類 | C majorでの例 | 説明の方針 |
| --- | --- | --- |
| Secondary dominant | A7 → Dm、D7 → G | V7/ii、V7/V。解決先の候補を示す |
| Parallel minorからの借用 | Fm、A♭、B♭ | iv、♭VI、♭VII。借用元と変更音を表示 |
| Minorのdominant | A minorでE7 | 第7音G♯による導音の形成 |
| Chromatic approach | A♭ → G → C | 音の動きに基づく解説。単一の機能と断定しない |
| 自由選択 | 任意root＋quality | 辞典から現在の調へ持ち込める |

コードを選ぶと、現在の調の音／変化音、解決候補、必要なら前後関係を示す。A7を押しただけなら「Dmへのsecondary dominantとして使える」、A7→Dmが実際に成立したら「ここではV7/ii→iiとして解釈できる」と区別する。

T/P/D分類は学習用の簡略モデル。iiiやviの機能、借用和音、ジャズの使い方は文脈依存である。静的なqualityだけで分析を確定しない。

分析器は候補ラベル・根拠・適用文脈を返す。生成器が与えた意図と後から推定した分析を分けて保持する。画面用の文字列を分析の唯一のデータにしない。

## 5. Chord Library（基本P1、拡張P2）

rootを選ぶと33種類のqualityをコード名のボタンで一覧表示する。ボタンで選択し、音声が利用可能ならその場で試聴する。family・qualityのプルダウンは置かない。「進行へ追加」は別操作とする。

辞典はモバイルも6列とし、小さなカテゴリ見出しと以下の学習順で表示する。Extensionsだけは9種類のため2行になる。

- Basic：major、minor、dim、aug、sus2、sus4。
- Seventh：M7、7、m7、m(M7)、m7♭5、dim7。
- Added tones / Sixth：6、m6、add9、m(add9)、6/9、7sus4。
- Extensions：M9、9、m9、11、m11、13、m13、M13、M7(♯11)。
- Altered：M7♯5、7♭5、7♯5、7♭9、7♯9、7(♭9,♯5)。

基本quality：major、minor、dim、aug、sus2、sus4、7、M7、m7、m7♭5、dim7。拡張：6、m6、add9、9、M9、m9等。

追加quality：7♭5、m(M7)、7sus4、7♯5、M7♯5、6/9、m(add9)、7♭9、7♯9、M7(♯11)、11、m11、13、m13、M13、7(♭9,♯5)。11系は6音、13系は7音を省略せず扱い、第5・第6転回にも対応する。コード辞典の聞き流しでは従来の17種類、音感の聞き流しでは全33種類を扱う。

選択コードについて表示するもの：

- symbol、構成音、rootからの音程（1 / 3 / 5 / ♭7等）。
- 鍵盤と発音、転回の選択、現在の調における位置。
- 「現れる調」の例：D7はG majorのV7、C majorのV7/Vとして利用可能。網羅的・唯一の帰属ではない。
- 「進行へ追加」と「試聴」を区別。

Cadd9とC9（後者は♭7を含む）、CM7とC7、Cm7♭5とC°7を区別する。楽理上の全構成音と、voicingで実際に発音する音を別々に表示する。拡張和音の省略・重複は後の機能とし、初期は省略しない。

## 6. 転回形・voicing・bass（P1の中核）

次の3層をデータモデルとUIの双方で分離する。

1. Chord：rootとqualityで決まる和音。例C = {C,E,G}。
2. Inversion：和音のどの構成音が実際のbassに来るか。
3. Voicing：その構成音をどのoctave・配置・重複で鳴らすか。

C3–E3–G3はroot、E3–G3–C4は第1転回、G2–C3–E3は第2転回。C3–G3–E4はopenなroot position。

### 操作と表示

- 選択コードのbass候補を構成音から選ぶ。triadはroot / 1st / 2nd、seventhは3rdまで。
- timelineにはC / C/E / C/G等、実際の響きに対応するsymbolを表示する。
- Romanの転回数字は別の表記層：triadの6、6/4、seventhの7、6/5、4/3、4/2。secondary dominantのslashとbass slashを混同しない。
- 鍵盤は実音MIDIを点灯し、bassを強調。根音とbassを別ラベルで表示。
- voicing modeは手動（配置を保持） / Root position / Smooth。新規sessionは手動を初期値とし、保存済み設定は保持する。全転回形で和音全体の±1 octave移動を提供し、MIDI 36〜96で保存・再生・鍵盤表示を一致させる。転回編集は現在の音域を引き継ぎ、他イベントの配置は変えない。Keep common tones / Bass motion / open配置は後から追加。
- 手動bass指定はautoより優先する。autoを有効にしても固定したイベントを勝手に変更しない。

### 最低音の定義

転回は伴奏全体の最低音で判定する。上声だけE–G–Cにして、その下にCのbassを鳴らすなら全体はroot positionでありC/Eではない。独立bass partを付ける場合も指定bassに従わせる。

C/Dのような非構成音bassはslash chordとして別データで表し、「第n転回」と呼ばない。コード編集の「ベース音」で任意の音名を指定すると、上の和音の配置を保ってその下に1音を追加する。指定変更は追加した1音だけを置き換え、「指定なし」で取り除く。構成音と同じ音名でも独立した低音として追加し、最大8音になる。

指定中の転回形操作は「上の和音の配置」として働く。追加ベースが引き続き最低音になるよう必要ならその音だけオクターブを下げる。±1 octaveはベースを含む全体を動かす。上の和音はMIDI 36〜96、追加ベースは24以上で上の和音より低く配置する。Root / Smoothでもベースの音名・綴りを保持し、手動再生は保存した実音をそのまま使う。

`ChordEvent.addedBass` に独立ベースの綴りを持ち、`bass` は上の和音の転回指定、`notes` は追加ベースを含む昇順の実音とする。表示・鍵盤・発音・移調・Undo・JSONは同じイベントに従う。追加ベース指定時のRomanや機能説明は「上の和音」の分析として示し、和音名を別のqualityへ自動変換しない。旋律生成も上の和音を基準とする。保存はschemaVersion 5 / `chordscape.session.v5`、既存v1〜v4を読み込んで移行する。

### Smoothの実装

- root/qualityを変えず、使用音域内の候補voicingを列挙する。初期の伴奏音域の目安はMIDI 48–76、必要なbassは36–60。
- scoreは声部の半音移動量、最大jump、bass移動、音域逸脱、低域の密集へのpenalty、共通音保持へのrewardから作る。
- 同声数では順序を保った対応づけを行う。三和音と四和音の間では挿入・削除cost付き対応を使う。配列indexを無条件に比較しない。
- online演奏では直前のvoicingから局所選択。確定済みtimelineはdynamic programmingで全体最適化できる。loop末尾→先頭の移動も評価。
- 同点時の規則を固定する。最初の和音は中央付近のroot positionから始める。
- 「最適」はこのcost内での意味であり、唯一の音楽的正解とは説明しない。古典和声の禁則検査を初期に暗黙追加しない。
- 説明は実際の差分から生成する。「共通音保持」と表示するなら、その声部の同じMIDI音が保持されていること。

比較例：C → G/B → Am → C/G → F、bassはC → B → A → G → F。root movementとbass movementを別の線／段で表示する。

**Am/GはAm三和音の転回ではない**。Gを含めたAm7/Gとして扱う場合は和音自体が変わる。転回のA/B比較でこれを同一和音の別配置と偽らない。

A/B機能は同じ進行・tempo・音色・長さでRoot / Smoothを再生する。seventhの第3転回も検証し、G7/FのbassがFでRomanはV4/2になることを確認する。

## 7. Timelineと保存（P1）

各イベントは安定ID、開始beat、duration、Chord、key context、bass/voicing設定を持つ。P1は順番とdurationから開始位置を導出してもよい。編集中のIDを配列indexにしない。

- Play / Pause / Stop、loop、現在beat、イベント位置を表示。
- 複製、削除、並び替え、duration変更、全消去（undo可能）を実装。
- Undo/Redo対象は進行・key events・設定のユーザー編集。再生tickは履歴に入れない。
- 最後のsessionと設定をlocalStorageへdebounce保存。storage禁止や容量超過でも演奏を続けられる。
- schemaVersion付きJSONのexport/import。import時に型・数値範囲・最大件数を検証し、不正データは読み込まない。
- 保存するのは楽曲データと設定。AudioContext、node、speech voice object、timer IDは保存しない。
- auto生成のseedと生成設定を保存。演奏時は確定済みvoicing/notesを利用し、Playを押すたびにランダムに変わらない。
- 移調やvoicing設定を変更したら派生データを明示的に再計算。importした古いschemaへの対応はmigrationまたは明確なエラーにする。

## 8. Auto Progression（P2）

完全ランダム抽選ではなく、style別の短いtemplate、和声機能の遷移、cadence制約を組み合わせる。最初はPopとJazzから始める。

| Style | 例／狙い |
| --- | --- |
| Pop | I–V–vi–IV、vi–IV–I–V等、triads中心 |
| Jazz | ii7–V7–IM7、IM7–V7/ii–ii7–V7 |
| Classical-ish（追加） | T–P–D–T、cadenceを明確に |
| City Pop / Lo-fi（追加） | seventh・借用・配置・rhythmをpreset化 |
| Film（追加） | pedalやchromatic mediant等を限定的に導入 |

後半のstyleは名前だけのボタンを作らず、生成規則と例を実装した段階で公開する。

入力：key、style、長さ（4/8/16小節）、harmonic rhythm、triad/seventh、outside率、cadence/loop、seed。複雑度の上昇に応じsecondary dominantsやborrowed chordsを許可し、tritone substitutionは後のJazz拡張とする。

生成pipeline：Roman progression → keyに応じたChord → bass制約 → voicing → playback events。生成意図（例V7/ii）をイベントへ付ける。

- フレーズ終端に目標を持たせ、ii→V、V→I/vi等の遷移はstyleに応じた重みで扱う。
- 「Generate」は停止中の明示操作。生成後は編集可能で、再生成はUndoできる。
- Auto連続モードは次のフレーズを事前生成してから再生。現在鳴っているフレーズを変えない。
- 同じseed・設定・generator versionなら同じ結果。お気に入りをJSONで保存可能。
- 制約が満たせない場合は無限再試行せず既知のtemplateへfallbackし、その旨を表示。

受入例：C majorでCM7 → A7 → Dm7 → G7が生成可能、IM7 → V7/ii → ii7 → V7と表示。再生と表示が一致する。

## 9. 五度圏と転調（P3）

SVGでinteractiveな五度圏を作る。major outer ring、relative minor inner ring、現在調、候補調、共有音を表示する。隣接は調号の近さを示すもので、唯一の転調距離や推奨順序とみなさない。

### 操作を区別

- クリック：target keyを選択し比較する。
- 「この調を選ぶ」：以後のパレットを即時変更。既存進行は維持。
- 「転調して進む」：bridgeを提案し、試聴・追加後、演奏中の指定beatでkey changeする。
- 「全体を移調」：既存曲を一括transpositionする。転調bridgeとは別。

共通コードはrootだけでなくqualityと構成音を比較。C majorとG majorの共通triadsはC、Em、G、Am。七の和音設定では共有集合が変わることがある。

例：C → Am → D7 → G。Amは旧調のvi、新調のiiとしてpivot候補、D7は旧調のV7/V／新調のV7、Gは旧調のV／新調のI。採用したkey-change境界と旧新両分析を表示する。bridgeを鳴らす前にUIだけ先の調へ移さない。

D7→Gだけでは一時的なtonicizationとも解釈できる。アプリがその後Gを調として維持する設計上の転調と、音楽的に聴き取れる転調の強さを区別して説明する。必要なら新調のcadenceを続ける。

最初は近親調、pivot chord＋target dominant＋tonicを実装。遠隔調は経由調を提案するかdirect modulationとして明示し、無理な共通コードを捏造しない。

Circle travelはC → G → D → A等を経由する連続モード。各区間の進行とkey eventsを生成して通常のtimelineで再生する。

## 10. Auto Melody（P4）

伴奏和音の上にrule basedで旋律を付ける。生成AIは不要。音数の少ない、反復のある旋律から始める。

### 共通規則

- 強拍でchord toneを高確率にし、弱拍はscale toneや経過音を許容する。
- 近接進行を優先し、ときどき跳躍、跳躍後の逆方向の動き、休符を入れる。
- 1–2小節のmotifを反復・変形する。毎拍独立抽選しない。
- 音域の初期目安はMIDI 60–84。伴奏より上に置くことを優先するが、常に聴感確認する。
- 調外和音では元のscaleだけに縛られず、その和音の構成音・変化音を優先。
- chord tone / scale non-chord tone / chromatic toneを色とラベルで区別。
- passing toneは前後の音の関係、approachは解決先を確認して付ける。弱拍の非和声音すべてをpassing toneと呼ばない。

新規生成は旋律generator version 2。8拍のモチーフに半拍・1拍・1.5拍・2拍と休符を組み合わせ、前半の輪郭に後半で応答する。等間隔の連続と同音連打を抑え、音域の中心を固定して和音変更ごとに高音側へ偏らないようにする。activityは輪郭の幅と移動量を調整し、大きな跳躍を抑えつつ跳躍後の反対方向を優先する。半音アプローチは短い弱拍の発音だけに適用し、休符を埋めない。

既存version 1の生成器と保存済み音符を保持する。旧sessionを読み込んだだけでは音符を変更せず、「旋律を再生成」または密度・動き・音域・Seed変更でversion 2へ移行する。同じversion・Seed・設定・進行からは同じ音符列を再現する。

### 2つの動作モード

**Timeline mode**：次の和音が分かるため、小節末のapproachや解決先を先読みして生成。seedを保存し同じ旋律を再演できる。Regenerate melodyは伴奏を変えない。

**Live mode**：ユーザーが次に押すコードは未知。現在の和音＋直前のmotifだけで短く先行生成する。将来和音を知っているかのような解決を約束しない。

- LiveにはImmediate / Next beatの切替。Next beatでは予定和音を表示し、境界前の最後の選択で上書き。
- Immediateは和音を短くcrossfade/releaseし、未発音のmelody予約を取消・再生成する。現在の旋律音は短くreleaseする等、決まった規則で処理。
- Next beatは伴奏と旋律の文脈を同じ境界で変更。
- Recordは実際に適用されたbeatとdurationを記録し、クリック時刻との差を混同しない。
- Liveからtimeline playbackへ切り替えるときは一方を止める。2つのtransportを重ねない。

操作：Melody on/off、density、音域、activity、音量、motif保持、seed。表示はpiano rollを先行し、五線譜は後回し。鍵盤上で伴奏とmelodyを別表示。

受入条件：和音を変更すると古い旋律が遅れて鳴らず、新しいchord toneへ追従する。Stopで両partが停止。乱数seedを固定した回帰検証が可能。

## 11. Listen / Passive Learning / Ear（P5）

日常の聞き流しでコード名と音を対応づける。コード辞典の「聞き流し」から専用sceneへ入る。

2026-09-17の合意により、**既定20分のセットを事前生成し、同じセットを繰り返す**方式を採用。ブラウザのライブ読み上げを繰り返す旧案に代え、同梱の日本語音声（VOICEVOX Nemo 女声1、コード名全体を一続きで合成）とPianoを1本の音声へまとめ、通常のaudio要素で画面オフ再生を目指す。

| モード | 選曲・案内 |
| --- | --- |
| 根音固定 | 指定root × 選択したquality。名前と音を対応づける |
| 調の感覚 | 指定調の7和音。名前とdegreeを読み、開始時と12和音ごとに主和音で基準を確認 |
| 完全ランダム | 12 pitch classes × 選択したqualityを独立抽選。同じ和音の連続も許可 |
| 調内・音だけ | 指定調の7和音をランダムに流す。読み上げと基準和音の割込みなし |

名前を使うモードはName → SoundとSound → Delay → Name → Same Soundを選択可能。コード名をそのまま機械に読ませず、root / accidental / qualityの発音辞書からコード名全体を事前合成する。degree / inversionの案内は独立したフレーズとして続ける。字幕、コード、鍵盤、最低音は同一cueから導出。

設定：root / key / quality、三和音／七の和音、転回、和音2 / 3 / 4 / 6秒、間隔0.5 / 1 / 2 / 3秒、セット5 / 10 / 20分。生成ごとに新しいSeed。反復オンなら同じセットをループし、オフならセット末尾で終了。日本語音声・Pianoを提供し、英語音声・声の切替・quizは後続。

### 事前生成と再生の同期

- 名前と和音を1本の22,050 Hz mono PCM16 WAVへ合成。短い和音を順次生成し、キャッシュに上限を設ける。
- 20分の長さを守り、最後の名前・和音を途中で切らない。末尾の端数は無音。
- 作成中は進捗とキャンセルを表示。完成後のユーザー操作で再生を開始。
- Stopとscene離脱で作成ジョブを破棄し、古い非同期完了は反映しない。URL、native audio、OSメディア操作を適切に解放。
- 背景で和音・speechの予約を継続する必要がない構成。聞き流しのaudioを通常演奏のvisibility pauseに接続しない。
- currentTimeで字幕と鍵盤を更新。Pause、シーク、ループ、復帰後も同じcueを表示。
- Media Sessionでロック画面／イヤホン操作に対応する。対応可否はfeature detectionし、実機で画面ロック・長時間反復・通話割込みを確認する。
- 音声取得失敗は成功表示しない。調内・音だけでは読み上げ音声を取得しない。
- 設定は進行とは独立保存。WAVダウンロードに著作者とライセンスを付記。

### 音感 / Ear Training（Phase 1）

下部ナビゲーションの6番目、`#ear` から開く。コード辞典の聞き流しとは独立し、音程・音階・コードのそれぞれに学習／聴き取り／想起を用意する。学習では基準を維持して自由に試聴する。聴き取りは2候補以上から始め、最初の回答で判定を固定する。想起は基準音またはカデンツとお題を提示し、本人が正解を聴いて確認する。聴き取りと想起で確認前の実音・鍵盤・正解の強調を隠す。

- 音程は0〜12半音。増4度と減5度は1候補。上行／下行／同時／ランダムを選べる。ランダム基準は全対象に共通のG3〜F♯4。下行は基準から下へ、同時は基準と上の音を鳴らす。
- 音階は主音を1とする。長調はI → IV → V7 → I、自然・和声的短音階はi → iv → V7 → i。短調の属七では導音を使い、出題範囲は自然短音階の♭7と和声的短音階の7を区別する。カデンツは毎問／調変更時／手動。想起でカデンツを省くときは主音を鳴らす。主音への解決は一例として示す。
- コードは辞典の分類・構成音と既存の転回形を使用。種類を均等に抽選してから根音と転回形を選ぶ。根音は常に表示し、転回形を許可した聴き取りでは和音の前に鳴らす。C6とAm7/C、Csus2とGsus4/Cなどを根音なしで一意に判定しない。比較は同じ根音で、可能なら同じ転回・近い音域とし、異なる構成音はpitch classで求める。

出題時に確定した実音を再生・判定・解説・鍵盤で共有する。音声はAudioEngineの音色・音量・停止処理とAudio clockを使う。練習用の短い音列は進行の再生イベントとして通知しない。条件変更・停止・画面移動で音声準備中の操作と発音予約を取り消す。練習設定は `chordscape.ear.v1` に分離し、問題・回答・正誤・統計は保存しない。

### 音感の聞き流し

`#ear` の「聞き流しを作成」から、現在の出題条件・音色を使って5 / 10 / 20分のセットを生成する。既定10分、ループはオフ。辞典と共通のWAV生成・再生処理を使い、ファイル完成後の再生操作で開始する。問題ごとの入力・採点はない。通常練習を中断しても回答状態を保持し、出題条件が変われば破棄する。

- 学習は名称 → 演奏。聴き取りは演奏 → 待ち時間（既定3秒）→ 名称。想起は基準 → お題 → 待ち時間（既定4秒）→ 正解音。聴き取りと想起では最後に同じ問題をもう一度演奏できる。問題間は既定2秒休止。演奏速度を変えても読み上げ・待ち時間は変えない。
- 音程の想起は上行・下行なら2音目、同時なら2音を重ねて確認する。ランダムでは方向も読み上げる。音階は階名・度数・両方に対応し、上下を使う想起では主音との位置関係も読み上げる。カデンツは出題条件の継承、毎問、調変更時、4問・8問ごとから選ぶ。定期再生でも調変更時はカデンツを鳴らす。手動設定は調の変わり目に主音を鳴らし、想起でカデンツがない問題でも主音を提示する。
- コードは全33種類の単独名と12根音を含めた名前を用意し、転回形ありでは転回位置も案内する。根音の基準音は想起と転回形ありの聴き取りで和音に先行する。
- 問題、発音、読み上げ、解答公開の時刻を同一のサンプル位置で管理する。聴き取りは名称の開始、想起は正解音の開始まで実音と鍵盤を隠す。ロック画面には種類と練習形式を表示する。条件変更や離脱で作成と再生を中止し、ループ切替だけは作成済みセットに反映する。
- 聞き流しの設定は `chordscape.ear.listen.v1` へ保存。出題順・回答・音声は保存せず、明示的にWAVをダウンロードできる。日本語の録音を使用し、UIは日本語・英語に対応する。

### コード辞典の聞き流しのQuizの段階的追加（未実装）

1. major/minor。
2. seventh quality。
3. root position vs inversion。
4. exact inversion。

答えは再生したVoicingから求める。同じ音高・音色に頼る暗記を避けるためrootやregisterを制御して変える。ただし転回問題では実際のbassを聴き取れる配置にする。

絶対的なroot名の同定とquality/degreeの相対聴音は異なる。Roman問題はkeyやtonic referenceを先に提示し、quality問題は必要に応じrootを変えても答えが変わらない設計にする。

## 12. 音色と再生エンジン

first commitはSoft synth、次にElectric piano風／Pad、licenseが明確なsampleを同梱できればPianoを追加。sampleが必要なら許諾・容量・出典をREADME等に記録する。外部CDNに初回の発音を依存させない。

- master、chord、melodyのgainを分離。polyphony制限、適度なheadroom、短いenvelope、必要ならlimiterを使用。
- 同時発音から開始し、arpeggio/strumは後から追加。random timingでUIと発音の同期を壊さない。
- musical timeはbeat、発音予約はAudioContext/Toneのclockに変換する。setInterval自体を音の正確な時刻としない。
- lookahead schedulerが短い未来を予約し、UIの描画は同じevent/timeに追従する。
- tempo変更はbeat位置を維持し、予約範囲外の未来に反映。再予約する場合は古い予約を確実に取り消す。
- engine APIの目安：unlock、audition、play、pause、stop、setTempo、setGains、dispose。
- stopはscheduler、voice、speech、UI pendingをまとめて終了。disposeはevent listenerも除去。
- 音源load失敗はfallback synthと再試行を提供し、無音のまま成功表示しない。
- AudioContextのsuspended/interrupted状態をUIへ通知する。React再renderで音声graphを作り直さない。

## 13. データモデルと責務境界

これは概念上の契約であり、下記の全型を空実装で初日から作る必要はない。

| 概念 | 主な内容 |
| --- | --- |
| SpelledPitch | letter、accidental、pitchClass。octave付き実音とは分離 |
| KeyContext | tonicの綴り、mode、scale variant |
| Chord | root、quality、intervals、任意のalterations。octaveを持たない |
| BassConstraint | auto / chord-member index / explicit bass pitch class |
| Voicing | MIDI notes、声部ID、実際のbass、使った構成音と省略、決定方式 |
| HarmonicAnalysis | degree、alteration、quality、appliedTo、機能候補、説明の根拠 |
| ChordEvent | id、beat/duration、Chord、bass制約、voicing policy、key context参照 |
| KeyEvent | beat、新KeyContext、bridge内での意図 |
| MelodyEvent | beat/duration、MIDI、velocity、役割と解決先 |
| Session | schemaVersion、tempo、meter、events、key events、設定、seed群 |
| PlaybackPlan | 確定したnotesと時刻、表示情報。Sessionから派生し再利用可能 |

数値例：C4=60とする。pitch class=0だけではC4なのかC3なのかは分からない。表示用symbolの文字列parseを全処理の中心にしない。

流れ：UI action → session reducer → music/analysis/voicingの純粋関数 → playback plan → audio scheduler。鍵盤やtimelineも同じplanから描画する。

乱数は注入可能なseeded RNG。audio singleton、日時、DOM、localStorageをmusic層へ持ち込まない。イベント編集で派生情報の更新が必要になったらrevisionを進め、古い計画と混ぜない。

## 14. 実装段階と完了判定

| 段階 | 実装内容 | 使える状態の判定 |
| --- | --- | --- |
| P0 / first commit | 開発基盤、CI、Pages、C majorの発音 | clean build、サブパス表示、開始と停止 |
| P1 / Playground | 全調、outside、timeline、基本辞典、転回、smooth、保存 | 自分で進行を作り、配置を比較し、保存・再生できる |
| P2 / Auto | Pop/Jazzの生成、分析、辞典拡張 | seed再現、編集可能、和音と解説が一致 |
| P3 / Circle | 五度圏、共通和音、転調bridge | key changeが音と同期し、旧新分析を表示 |
| P4 / Melody | timeline旋律とLive追従、piano roll | 手弾きの和音変更に追従し古い予約が残らない |
| P5 / Listen | 名前→音、音→名前、転回、quiz | speech失敗・Stop・復帰でも進行が破綻しない |

基本辞典と転回は後付け扱いにせずP1に入れる。まずP1を実用的に完成させる。P2–P5は同じモデルを使って追加する。

## 15. 検証の重点

### 楽理と音の一貫性

- C major / F major / F♯ major / A minorの綴り・構成音。
- C7とCM7、Cadd9とC9、Bm7♭5とB°7の区別。
- C/E、C/G、G7/Fの実音bassと表示。
- 手動転回がautoに上書きされない。
- 独立bassを追加してもsymbolが実際の最低音と一致。
- 転回だけを変えたA/Bでchordの構成が変わらない。
- 移調で相対進行を保ち、key切替だけでは既存音高が変わらない。

### 時刻制御

fake clockとscheduler adapterでStop後の未発音イベント、Pause/Resume、tempo変更、loop境界、古いspeech callbackを検証する。大部分のUI snapshotを量産するより、音が残る条件とデータ不整合を重点的に潰す。

### ブラウザでの確認

主要操作のE2E、サブパス配信、desktop/mobile、keyboard navigationを確認。実機でChrome系・Firefox・Safariを確認し、とくにSafari/iOSの音声開始と復帰、voice取得は手動確認事項とする。headlessで聴感の自然さを検証済みとはしない。

### 聴感チェック

C→G→Am→Fのroot/smooth比較、C→A7→Dm→G7、C→Fm→C、C major→G majorのbridgeを聴く。連打時のclick、音量差、低域の濁り、メロディの単調さを確認し、最適化scoreだけで品質を判断しない。

## 16. 初期版の完成像

ユーザーが調を選び、和音を押し、転回やbassを変え、その進行を繰り返し聴ける。表示が実際の音に忠実で、調外の音も自由に試せる。その上に進行生成、五度圏の移動、旋律、聞き流しを順に積み上げる。

優先順位は **操作してすぐ鳴ること → 音と表示の整合性 → 学習上の説明 → 生成の高度さ** とする。


## 実装の詳細

### 保存・配置の仕様

新規sessionの配置は「手動（配置を保持）」が初期値。最初のコードは基本形から始まり、転回・オクターブの変更後は確定MIDIをそのまま再生・保存します。転回変更は現在の音域を引き継ぎ、オクターブ上下は和音全体を12半音移します（MIDI 36〜96）。編集対象以外の実音は変えません。Root / Smoothへの変更は全体に適用し、手動へ戻すとその配置を保持。A/B試聴は保存した配置を書き換えません。既存sessionの設定と実音は読込時に保持します。

`src/music` は楽理・分析・配置の純粋関数、`src/state` は履歴とsession検証、`src/audio` はTone adapterと注入可能な時計のscheduler、UIは同じイベントのnotesから表示します。実音の構成音は省略・重複しません。

sessionは `schemaVersion: 4`、設定と安定ID付きイベント（Chord、調、duration、bass制約、policy、確定MIDI notes、任意の生成意図・転調意図）、調の切替イベント（eventId、beat、Key、切替意図）、生成時の設定・seed・フレーズ番号・編集済みフラグを保持します。JSONは5MB・256和音イベント、40–200 BPM、手動設定は0.25–16拍（Live記録は0より大きい実測拍数を保持）、音高とbass・生成意図の整合性を検査します。未編集の生成結果はseedから再現した内容とも照合します。無効／未知schemaは変更を加えず拒否します。400msのdebounce保存が失敗しても演奏と書出しを続けられます。

既存のschemaVersion 1 / 2 / 3は確定MIDI・音色・設定を保持して4へ移行します。旧データでは旋律をオフにして移行します。音色フィールドがなければPianoを補います。localStorageは `chordscape.session.v4` を優先し、なければ旧 `chordscape.session.v3` / `chordscape.session.v2` / `chordscape.session.v1` を移行して利用します。旧保存データは削除しません。

Smoothはオンラインでは直前配置から選び、進行への適用とA/Bでは動的計画法で選びます。冒頭は中央寄りの基本形、同点は固定順序。声部の挿入／削除、移動・跳躍、bass、低域密集、共通MIDI保持、ループ末尾→先頭を評価します。手動bass制約は全モードで優先します。これは定義したコスト内での最適化で、聴感上の唯一の正解ではありません。

### P2の進行生成

入力は調、Pop / Jazz、4 / 8 / 16小節、2 / 4 / 8拍ごとの和音変更、三和音／七の和音、調外和音の確率、終止／ループ、配置、32-bit seedです。Popは短い定番型、Jazzはii–V–I・ターンアラウンドを使い、前のフレーズ末尾からの機能の移行に重みを付けます。終止は主和音、ループは冒頭の主和音へつながるIVまたはV（JazzはV）で終えます。I–V–vi–IVもそのままループできます。調外0%の短調では自然短音階のvを保持します。

調外の確率は候補位置で置換を検討する確率です。解決先を持つsecondary dominantや同主調からの借用を選び、全体に占める調外和音の割合を厳密には指定しません。無限に抽選せず8候補までで既知のパターンへfallbackし、その旨を表示します。4小節・8拍間隔では2和音しかなく、調外和音の挿入余地がないことを表示します。

**C major / Jazz / 4小節 / 4拍間隔 / 七の和音 / 調外100% / ループ / Seed 42**で **CM7 → A7 → Dm7 → G7** を生成できます。表示は **IM7 → V7/ii → ii7 → V7**。A7の解決候補に対してDm7が実際に続く場合だけ、その関係を説明します。並べ替え後は現在の並びを再分析し、保存された生成時の意図とは別に表示します。

`src/music/generation.ts` はDOM・時計・音声に依存しない純粋な生成関数です。generator version 1、Mulberry32、seed、設定、フレーズ番号が同じならChord・意図・ID・voicing・notesは同じです。PlayやJSON読込で乱数を引き直しません。移調などで編集した後は「生成後に編集済み」とし、元の生成条件も残します。

「連続生成を開始」は最初と次のフレーズを確定してから再生します。audio clockへの予約では準備済みフレーズを参照し、その次を予約callbackの外で作ります。現在のフレーズを先に書き換えません。Pause / Resumeやテンポ変更で予約を作り直してもフレーズ番号を保ちます。Stop・音色変更・進行編集で連続生成を終了します。

連続生成は現在のフレーズをtimelineと保存データに保持し、過去のフレーズを無制限には蓄積しません。自動切替はUndo履歴を増やさず、開始前の進行へ戻せます。好きなフレーズで一時停止／停止してJSONへ保存できます。準備に失敗した場合は通知し、準備済みの範囲で終了します。

### P3の五度圏・転調

「五度圏」はSVGの外側に長調、内側に平行短調を表示します。12スロットの異名同音表記はシャープ系／フラット系で切り替えられます。現在調は●、比較する調は上線でも識別できます。Tab / Enter / Spaceのほか、左右矢印で隣、上下矢印で外周／内周を選べます。隣接は調号の近さであり、唯一の転調距離や推奨順序ではありません。

- 調のクリックは比較のみ。「この調を選ぶ」で次のパレットの調を変更します。既存のコード・確定音高・文脈は保持します。
- 共有音はpitch classを比較し、異なる綴りは両方を表示します。共通和音は根音だけでなくqualityと全構成音を比較します。C / Gの共通三和音はC・Em・G・Am、七の和音はCM7・Em7・Am7です。
- 「転調して進む」は進行末尾の調から、進行が空ならパレットの調から提案します。C→GならC → Am → D7 → G。末尾へ追加する場合、出発調の主和音は重ねずAmから接続します。新調のiiやIVを優先して共通和音を選び、続く属七→主和音を作ります。短調の属七は導音を含みます。共通和音のない組合せは直接転調と明示します。
- 提案・再生・イベント選択で旧調／新調の分析を併記します。Amはvi / ii、D7はV7/V / V7、GはV / I。「新調での終止を続ける」で新調のIV（短調はiv）→V7→I/iを追加できます。これはアプリの採用する解釈で、D7→Gだけなら一時的主音化とも聴けます。
- 「ブリッジを試聴」は提案だけを一時再生し、保存した調や進行を変えません。「進行に追加」はUndo可能な編集です。追加時点ではパレットの調を変えず、新調の主和音の発音開始で切り替えます。
- 再生時は音声clockが示すイベントの調を表示・維持します。Stop後は最後に到達した調を保持し、再生し直すと冒頭の調から始めます。Pause / Resume、テンポ変更、ループでも音と同じsnapshotを使います。先読み予約は画面を先に切り替えません。
- 「五度圏を巡る」はパレットの調から時計回り／反時計回りの12区間と帰着を一括生成し、通常のタイムラインとしてループ再生します。C→G→D→A…→Cを繰り返し、進行と調の切替を保存・編集・移調できます。開始は進行を置き換えますがUndoで戻せます。

調の切替一覧はタイムラインから開けます。各和音が保持する調が変わる位置をKeyEventとして保存し、長さ・並べ替え・削除の編集で同時に再計算します。和音を移動するとその和音の調も移動するため、調の往復が増える場合があります。Undo/Redoで境界ごと復元します。JSON読込は調の切替位置・参照先・文脈とコード列の一致も検査します。全体移調では転調意図の旧調／新調を含め同じ半音差で移します。

楽理の確認元: [Open Music Theory: Extended Tonicization and Modulation](https://viva.pressbooks.pub/openmusictheory/chapter/extended-tonicization-and-modulation-to-closely-related-keys/)。

### P4の旋律生成

「生成」ページの「旋律の生成」で設定します。入力済みまたは生成済みの進行がある場合だけ操作できます。初期状態は旋律オフです。「旋律を鳴らす」をオンにし、Timeline / Liveのどちらで演奏するかを選びます。旋律の音色はSoft synth、音量は伴奏とは別に調整できます。master音量は両方に適用します。

**Timeline**：進行がある状態で旋律をオンにすると、確定した音符列を付けます。「旋律を再生成」は伴奏のコード、転回、確定音高、長さを変更せず、旋律Seedを1進めて生成します。Undoで元の旋律へ戻せます。Play / Pause / Resume / Stop、ループ、テンポ変更は伴奏と旋律を同じaudio clockで処理します。Playのたびに乱数を引き直しません。P2の連続生成では次の和音列と旋律を事前準備し、P3の巡回では各コードが持つ調に沿います。

- 初期音域はMIDI 60–84。48–96の間で最低1オクターブを指定できます。伴奏の上を優先し、範囲内に該当する和声音がなければ指定音域を優先します。
- 4/4を前提に、和音の開始と強拍では和声音を使います。弱拍ではその調の音や、実際の次の和声音へ向かう半音のアプローチを許容します。A7ならC♯のように、元の調にない和音構成音も候補にします。
- 密度に応じて2拍・1.5拍・1拍・半拍を混ぜた音符と休符を使います。0%でも最も疎なパターンを演奏し、無音にする操作は旋律オフ／音量0です。同音の連続を抑え、activityで輪郭の幅と動きを増やし、大きな跳躍の後は逆方向を優先します。
- 新しいモチーフは8拍のリズム・輪郭。前半の上昇／下降と後半の応答、末尾の長めの音を組み合わせます。保持オンなら再生成時もモチーフSeedを維持し、音の選び方を変えます。保持オフでは再生成時にモチーフも更新します。旋律generator version 2、旋律Seed、モチーフSeed、設定、進行が同じなら同じ結果です。旧version 1の生成と保存済み音符は保持し、再生成または密度・動き・音域・Seedの変更で新方式へ切り替えます。
- ピアノロールは16拍単位で現在位置を表示し、停止中はタイムラインの和音選択でその位置を表示します。和声音／音階内の非和声音／半音階的な音／休符を色と記号で区別し、詳細リストに音名・拍・分類を表示します。鍵盤は伴奏を●（bassは◆）、旋律を▲で区別します。
- 経過音は実際の前後の和声音を同方向に1–2半音ずつ結ぶ場合に表示します。休符や離れた音では付けません。次の和音へのアプローチも、実際の次の和声音への隣接した解決を確認して表示します。

**Live**：「Liveで演奏」からホームへ戻り、パレットのコードを押して開始します。現在の和音とモチーフから8拍の旋律を生成して反復し、まだ押されていない将来の和音は予測しません。新しいコードの旋律の最初はその和声音です。

- Immediateは現在のaudio clockで適用し、古い未発音の旋律を取り消します。発音中の伴奏・旋律は18ms以内でreleaseし、新しい音へ移ります。
- Next beatは次の整数拍に適用します。境界前の最後の選択を採用し、予定コードと適用拍を表示します。既に120msの先読み範囲で予約した候補でも、上書き時に取り消して置き換えます。
- Recordオンなら実際に適用されたコードを進行の末尾に記録します。選択拍と適用拍を区別し、次の切替・Pause・Stop時に実際の継続拍数を確定します。短いImmediateの区間も四分音符などへ量子化しません。長い区間は最大16拍ごとのイベントに分けます。旋律も当該区間の確定フレーズを切り出し、記録後に別の旋律を生成し直しません。
- Recordオン／オフの変更は停止中に行います。Live中のUndoや進行編集は先に停止します。「再生」または「Timelineで演奏」へ切り替える場合もLiveを停止し、2つのtransportを重ねません。タブ非表示・音声context中断は一時停止します。
- 密度・音域・activity・Seed・旋律オン／オフの変更は停止して反映します。音量は演奏を続けながら変更できます。

schemaVersion 4は設定に旋律version・2つのSeed、各和音に音符の相対beat・duration・MIDI・綴り・分類・解釈、Live記録に適用拍／選択拍を保持します。JSONでは最大128音符／和音、32768音符／session、音域48–96、時刻・音名・分類・解釈の整合性を検査します。伴奏を編集すると旋律オンでは同じ設定から再計算し、オフでは古い旋律を破棄します。全体移調は確定旋律も移し、上限／下限に収まらない場合はオクターブを折り返します。変換後のラベルは再分析します。

表記の確認元: [Open Music Theory: Embellishing Tones](https://viva.pressbooks.pub/openmusictheory/chapter/embellishing-tones/)。

### 拡張和音の表記

Cadd9はC–E–G–D、C9はC–E–G–B♭–D。すべての構成音を省略・重複せず発音し、9thを最低音にする配置にも対応します。6 / m6 / add9 / 9 / M9 / m9は古典的転回数字を付けず和音の種類を保ち、付加6度を含むローマ数字は `I(add6)` のように区別します。実際の最低音はslash名・bass表示・鍵盤で確認できます。

表記の確認元: [Open Music Theory: Chord Symbols](https://viva.pressbooks.pub/openmusictheory/chapter/chord-symbols/)、[Tonicization](https://viva.pressbooks.pub/openmusictheory/chapter/tonicization/)。

### 音色・サンプル

Electric pianoは減衰するFM音源、Padは緩やかな立ち上がりの倍音合成、Soft synthは控えめな倍音合成です。発音ごとの軽量なWeb Audio voiceをToneの時計で予約し、35 Hzのhigh-pass、gain envelope、limiterを通します。Stopは発音前の予約を取り消し、発音中は18msで減衰させます。音色を変更すると演奏を停止します。

PianoはAlexander Holm作 **Salamander Grand Piano / CC BY 3.0**の17サンプル（C2–C6、約1.25 MB）を同梱しています。音声開始後、初めて使うときだけアプリのサブパスから読み込み、外部CDNには接続しません。読込失敗時はElectric pianoに戻して再試行を表示します。出典、変更の有無、原文の著作者表記、ライセンス全文、ファイルのSHA-256は [同梱音源の帰属表示](../public/samples/salamander/ATTRIBUTION.md) にまとめています。

### P5の聞き流し

コード辞典の「聞き流し」から入ります。選択中の根音と調を初期値に、4モードを選べます。

- 根音固定：対象のコード種をランダムに選択。
- 調の感覚：調内7和音の名前と度数。開始時と12和音ごとに調と主和音を確認。
- 完全ランダム：12 pitch classesと対象のコード種を独立に抽選。同音の綴り違いを別枠にせず、直前と同じ和音も許可。
- 調内・音だけ：調内7和音をランダム再生。音声の読み上げも主和音の割込みもなし。

「名前→和音」「和音→名前→同じ和音」、2 / 3 / 4 / 6秒の和音、0.5 / 1 / 2 / 3秒の間隔、転回あり／なしを選べます。セットは既定20分（5 / 10分も選択可能）。「セットを作る」で新しいSeedを発行し、完成後に「再生」を押します。「セットを繰り返す」をオフにすれば、セット末尾で自然終了します。繰り返しは同じ並びを再生します。

日本語の短い名前クリップとPianoを端末内で事前に合成し、22,050 Hz / mono PCM16の1本のWAVとしてネイティブのaudio要素で再生します。20分で約50.5 MiB。短い和音ごとのOfflineAudioContextと最大12個のキャッシュを使い、20分のfloat音声バッファを作りません。セット末尾で名前や和音を切らず、残りは無音にします。背景でWeb Speech APIやJavaScriptの予約タイマーを動かし続ける方式ではありません。

再生・Pause・Stop・前後の和音へ移動、ネイティブのシーク、対応ブラウザのMedia Session操作を利用できます。画面非表示では聞き流しを停止せず、復帰時はaudio要素のcurrentTimeから字幕・コード・鍵盤を更新。通常の演奏との同時再生は行わず、別sceneへ移動すると停止・音声URLを解放します。Stopは作成中の処理も取り消し、遅れて再生を始めません。

設定とSeedは `chordscape.listen.v1` に独立保存し、進行JSONを変更しません。生成済みWAVはメモリ内のみで、再読込後は再作成が必要です。「音声を保存」で端末へ保存できます。WAVのRIFF INFOに両音源の著作者・ライセンスを埋め込みます。

名前音声は **VOICEVOX Nemo 女声1（ノーマル）**。コード名を一続きで生成したMP3と、調・度数・転回形の案内を同梱しています。選択したモードで使う音声だけを取得・展開します。[出典・利用条件・変更内容](../public/speech/ja/ATTRIBUTION.md) とSHA-256付きmanifestを保持し、画面と書出しWAVにもVOICEVOX Nemoのクレジットを表示します。日本語音声のみで、英語UIでもその旨を表示します。

画面ロック中の長時間再生、イヤホンのリモコン、通話割込みからの復帰はiPhone / Android実機での確認が必要です。Chromiumのモバイルエミュレーションだけで実機対応を保証するものではありません。
