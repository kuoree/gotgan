# 취향곳간

네이버, 카카오, 리디에서 보던 웹툰과 웹소설을 한곳에 담고 이어보는 웹앱입니다. 가입이 없고, 만든 사람의 서버도 없습니다.

**[취향곳간 열기](https://kuoree.github.io/gotgan/)** · [개인정보와 출처](https://kuoree.github.io/gotgan/privacy.html) · [문의](https://github.com/kuoree/gotgan/issues)

- **담기**: 제목을 적거나 공유 문구를 붙여넣으면 제목, 플랫폼, 링크를 나눠 담습니다. 여러 편이나 엑셀 표도 됩니다.
- **이어보기**: 어디까지 봤는지 +1로 올리고, 보던 곳으로 바로 갑니다.
- **티어와 취향**: 끌어서 줄 세우고, 좋아하는 키워드를 찾고, 그림으로 저장합니다.
- **백업**: 사용자 본인의 구글 드라이브에 저장합니다. 여러 기기의 기록은 알아서 합쳐집니다.

## 기록은 어디에 있나요?

| 곳 | 내용 |
| --- | --- |
| 이 기기의 브라우저 | 모든 기록. 인터넷이 없어도 열립니다 |
| 사용자의 구글 드라이브 | 백업을 켠 사람만. 앱 전용 숨김 공간 |
| 파일 | 직접 저장한 JSON 백업과 CSV |

사이트를 업데이트해도 기록은 남습니다. 단, 브라우저의 기록은 주소에 묶여 있어서 **사이트 주소를 바꾸면 따라오지 않습니다.** 주소를 바꿔야 한다면 먼저 사용자에게 백업을 안내하세요.

## 고치고 배포하기

Node.js 24가 필요하고, 따로 설치할 패키지는 없습니다.

```sh
npm run dev    # http://localhost:8080 에서 확인
npm test       # 시험
```

`main`에 올리면 시험을 통과한 경우에만 GitHub Pages로 배포됩니다. 새 버전을 낼 때는 `public/js/config.js`와 `package.json`의 버전을 올리세요.

| 파일 | 하는 일 |
| --- | --- |
| `public/js/model.js` | 기록의 형태와 합치는 규칙 |
| `public/js/store.js` | 기기에 저장 |
| `public/js/drive.js`, `google.js` | 드라이브 백업, 구글 연결 |
| `public/js/share.js` | 공유 문구 읽기. 플랫폼은 여기에 추가 |
| `public/js/catalog.js`, `tools/catalog.mjs` | 만화규장각 작품 찾기, 목록 만들기 |
| `public/js/files.js` | 파일로 내보내기, 불러오기, 6.0 기록 이전 |
| `public/js/templates.js`, `example.js` | 처음 들어 있는 칸, 웹툰 예시 |
| `public/js/ui/` | 화면 |
| `public/js/config.js` | 주소, 버전, 구글 클라이언트 ID |

### 기록의 형태를 바꿀 때

이미 쓰고 있는 사람의 기록이 깨지지 않도록 지켜 주세요.

1. 칸을 새로 더하는 것은 괜찮습니다. 있던 칸의 이름이나 뜻은 바꾸지 마세요.
2. 예전 앱이 읽을 수 없게 바뀐다면 `drive.js`의 `FORMAT`을 올리세요. 예전 버전은 백업을 건드리지 않고 새로 고침을 안내합니다.

### 만화규장각 목록

1. Settings → Secrets and variables → Actions에 `KMAS_KEY`를 넣습니다. 코드에는 적지 않습니다.
2. Actions → **만화규장각 목록 받기** → **연결만 확인**을 실행합니다.
3. 건수가 나오면 **전체 목록 받기**를 실행합니다. 약 500번 호출합니다(하루 한도 1,000번).

제목, 작가, 장르, 플랫폼만 저장하고 19세 작품, 표지, 줄거리는 담지 않습니다. 목록이 없어도 앱은 그대로 동작합니다.

### 구글 설정

Google Auth Platform의 웹 클라이언트에 필요한 값입니다. 권한은 `drive.appdata` 하나만 씁니다.

- 승인된 JavaScript 원본: `https://kuoree.github.io`
- 승인된 리디렉션 URI: `https://kuoree.github.io/gotgan/`

글꼴 Pretendard는 [SIL Open Font License 1.1](public/fonts/LICENSE.txt)을 따릅니다.
