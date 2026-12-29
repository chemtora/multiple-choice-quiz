// ゲームの設定。授業に合わせてここだけ書き換えてください。
window.QUIZ_CONFIG = {
  // タイトル画面に出る名前
  title: '四つ辻クエスト',

  // 標準で読み込む問題ファイル。URLに ?q=week2 を付けると week2.csv に切り替わります。
  csv: 'questions.csv',

  // クリアコードの合言葉。授業や学期ごとに必ず変更してください。
  // teacher/verify.html でコードを読むときも、同じ合言葉が必要です。
  secret: 'HN4F1GatQV5Uxot-GOTv',

  // 体力と、1回まちがえたときのダメージ
  maxHp: 100,
  damage: 25,

  // true: 出題順を毎回シャッフル / false: CSVの順番どおり
  shuffleQuestions: true,

  // 出題数。0 なら全問。10 にすると、毎回10問だけ選んで出題します。
  questionCount: 0,

  // 学籍番号として受け付ける形（全角は半角に、小文字は大文字に直してから判定）
  // 例: 数字8桁だけにするなら /^[0-9]{8}$/
  idPattern: /^[0-9A-Z-]{3,20}$/,
  idHint: '半角英数字とハイフン、3〜20文字',
};
