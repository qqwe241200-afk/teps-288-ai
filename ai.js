(() => {
  'use strict';

  const URL = 'https://udaxslciogkrdypcuzlt.supabase.co';
  const KEY = 'sb_publishable_EQaZU9oI9_9NI45fhFSKUQ_qnm61Kzm';

  const client = window.supabase.createClient(URL, KEY);
  const view = document.querySelector('#view');
  const nav = document.querySelector('#nav');

  function add(tag, text, parent = view) {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.appendChild(e);
    return e;
  }

  function button(text, action) {
    const b = add('button', text);
    b.onclick = action;
    return b;
  }

  async function openAI() {
    view.replaceChildren();
    add('h2', 'AI 영어 선생님');

    const { data, error } =
      await client.auth.getSession();

    if (error) {
      add('p', '로그인 상태 확인 실패');
      return;
    }

    if (!data.session) {
      add('p', '등록한 개인 계정으로 로그인하세요.');

      const email = add('input', '');
      email.type = 'email';
      email.placeholder = '이메일';

      const password = add('input', '');
      password.type = 'password';
      password.placeholder = '비밀번호';

      const status = add('p', '');

      const login = button('로그인', async () => {
        login.disabled = true;
        status.textContent = '로그인 중...';

        try {
          const result =
            await client.auth.signInWithPassword({
              email: email.value.trim(),
              password: password.value
            });

          if (result.error) {
            status.textContent = '로그인 실패';
          } else {
            password.value = '';
            await openAI();
          }
        } catch {
          status.textContent = '연결 오류';
        } finally {
          login.disabled = false;
        }
      });
      return;
    }

    add('p', '개인 계정 로그인 완료');

    button('로그아웃', async () => {
      await client.auth.signOut();
      openAI();
    });

    const mode = add('select', '');

    [
      'TEPS 어휘',
      'TEPS 문법',
      'TEPS 청해',
      'TEPS 독해',
      '일상 영어회화',
      '여행 영어회화',
      '직장 영어회화',
      '간호 건강상담',
      '대학원 영어',
      '학술 논문 영어',
      '영어 문장 교정'
    ].forEach(x => add('option', x, mode));

    const input = add('textarea', '');
    input.placeholder = '질문 또는 영어 답변을 입력하세요.';
    input.rows = 5;

    button('음성 입력', () => {
      const R = window.SpeechRecognition ||
                window.webkitSpeechRecognition;

      if (!R) {
        alert('음성 인식 미지원: 직접 입력하세요.');
        return;
      }

      const r = new R();
      r.lang = 'en-US';
      r.onresult = e => {
        input.value = e.results[0][0].transcript;
      };
      r.onerror = () => alert('음성 인식 실패');
      r.start();
    });

    const send = button('AI 선생님에게 질문', ask);
    const output = add('p', '');
    output.style.whiteSpace = 'pre-wrap';

    async function ask() {
      if (!input.value.trim()) return;

      send.disabled = true;
      output.textContent = 'AI 답변 생성 중...';

      try {
        const { data } =
          await client.auth.getSession();

        if (!data.session) {
          output.textContent = '다시 로그인하세요.';
          return;
        }

        const response = await fetch(
          URL + '/functions/v1/teps-ai',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': KEY,
              'Authorization':
                'Bearer ' + data.session.access_token
            },
            body: JSON.stringify({
              message:
                '학습 분야: ' + mode.value +
                '\n영어 초급 한국인 학습자입니다.' +
                '\n목표: NEW TEPS 288, CEFR B1.' +
                '\n한국어 설명과 영어 예문을 제공하세요.' +
                '\n' + input.value.trim()
            })
          }
        );

        const result = await response.json();

        if (!response.ok) {
          output.textContent =
            '요청 실패 (' + response.status + '): ' +
            (result.error || result.message || '');
          return;
        }

        output.textContent =
          result.reply || '응답 내용이 없습니다.';

      } catch {
        output.textContent = '서버 연결에 실패했습니다.';
      } finally {
        send.disabled = false;
      }
    }

    button('답변 읽어주기', () => {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();

      const u = new SpeechSynthesisUtterance(
        output.textContent
      );
      u.lang = 'en-US';
      u.rate = 0.85;
      speechSynthesis.speak(u);
    });

    add('p', '하루 AI 요청 제한 목표: 50회');
    add('small', '실제 근로자의 개인정보는 입력하지 마세요.');
  }

  const menu = add('button', 'AI 선생님', nav);
  menu.onclick = openAI;
})();
