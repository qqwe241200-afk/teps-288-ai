(() => {
  'use strict';

  const URL = 'https://udaxslciogkrdypcuzlt.supabase.co';
  const KEY = 'sb_publishable_EQaZU9oI9_9NI45fhFSKUQ_qnm61Kzm';

  if (!window.supabase) return;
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


    const history = [];
    const conversation = [];
    const panel = add('section','');
    const status = add('p','',panel);
    const question = add('p','',panel);
    question.style.whiteSpace='pre-wrap';
    const choices = add('div','',panel);
    const feedback = add('p','',panel);
    feedback.style.whiteSpace='pre-wrap';
    let busy=false;
    async function requestV5(message){
      const {data,error}=await client.auth.getSession();
      if(error||!data.session)throw Error('다시 로그인하세요.');
      const response=await fetch(URL+'/functions/v1/teps-ai',{
        method:'POST',headers:{'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+data.session.access_token},
        body:JSON.stringify({message})
      });
      const result=await response.json();
      if(!response.ok||typeof result.reply!=='string')throw Error('AI 요청 실패 ('+response.status+')');
      return result.reply;
    }
    function storeV5(entry){
      const k='teps288-v1';
      const raw=localStorage.getItem(k);
      const record=typeof s!=='undefined'?s:JSON.parse(raw||'{}');
      if(!Array.isArray(record.aiV5))record.aiV5=[];
      record.aiV5.push(entry);
      localStorage.setItem(k,JSON.stringify(record));
      // Keep the existing in-memory state in sync when available.
      if(typeof s!=='undefined')s.aiV5=record.aiV5;
    }
    const generate=add('button','AI 새 문제 생성',panel);
    generate.onclick=async()=>{
      if(busy)return;
      if(!mode.value.startsWith('TEPS')){status.textContent='TEPS 영역을 선택하세요.';return;}
      const category=mode.value;
      busy=true;generate.disabled=true;status.textContent='문제 생성 중';choices.replaceChildren();question.textContent='';feedback.textContent='';
      try{
        const raw=await requestV5('NEW TEPS 288 목표 초급 학습자용 '+category+' 새 연습문제 1개. 공식 기출 아님. JSON만 반환: {"question":"질문","audio":"청해 대본 또는 빈 문자열","options":["A","B","C","D"],"answer":0,"explanation":"한국어 해설"}. answer는 0~3 정수. 이전 문제와 다른 내용: '+JSON.stringify(history.slice(-5)));
        const q=JSON.parse(raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));
        if(typeof q.question!=='string'||!Array.isArray(q.options)||q.options.length!==4||!q.options.every(x=>typeof x==='string')||!Number.isInteger(q.answer)||q.answer<0||q.answer>3||typeof q.explanation!=='string'||(category==='TEPS 청해'&&(!q.audio||typeof q.audio!=='string')))throw Error('문제 형식 오류. 다시 생성하세요.');
        history.push(q.question);
        question.textContent=q.question;status.textContent='AI 생성 연습문제 · 정답 검증 필요';
        if(category==='TEPS 청해'){const b=add('button','대본 듣기',choices);b.onclick=()=>speak(q.audio);}
        q.options.forEach((option,i)=>{const b=add('button',option,choices);b.onclick=()=>{
          choices.querySelectorAll('button').forEach(x=>x.disabled=true);
          feedback.textContent=(i===q.answer?'정답':'오답')+' · 정답: '+q.options[q.answer]+'\n'+q.explanation;
          try{storeV5({type:'quiz',category,question:q.question,options:q.options,answer:q.answer,selected:i,correct:i===q.answer,explanation:q.explanation,at:new Date().toISOString()});}catch(e){status.textContent='기록 저장 실패: '+e.message;}
        };});
      }catch(e){status.textContent=e.message;}finally{busy=false;generate.disabled=false;}
    };
    const review=add('button','AI 문제 기록·오답 보기',panel);
    review.onclick=()=>{
      if(busy)return;
      choices.replaceChildren();question.textContent='';feedback.textContent='';
      try{const rows=JSON.parse(localStorage.getItem('teps288-v1')||'{}').aiV5||[];
      const quizzes=rows.filter(x=>x.type==='quiz');status.textContent='AI 문제 '+quizzes.length+'회 / 정답 '+quizzes.filter(x=>x.correct).length+'회';
      quizzes.filter(x=>!x.correct).slice(-20).reverse().forEach(x=>add('p',x.question+' / 정답: '+x.options[x.answer]+' / '+x.explanation,choices));
      }catch{status.textContent='기록 읽기 실패';}
    };
    const coach=add('button','회화 교정·B1 평가',panel);
    coach.onclick=async()=>{
      if(busy||!input.value.trim())return;
      busy=true;coach.disabled=true;status.textContent='평가 중';
      const answer=input.value.trim();
      try{const reply=await requestV5('이전 대화: '+JSON.stringify(conversation.slice(-6))+'\n영어 학습자의 답변을 평가하세요. 분야: '+mode.value+'\n답변: '+answer+'\n문법, 어휘, 전달력, 자연스러움, 수정 문장, 다음 영어 질문을 제공하세요. CEFR B1 도달 여부는 이 답변에 한정한 잠정 평가이며 발음과 전체 수준은 평가 불가라고 명시하세요.');
      conversation.push({answer,reply});output.textContent=reply;storeV5({type:'coach',category:mode.value,answer,reply,at:new Date().toISOString()});status.textContent='평가 및 기기 저장 완료';
      }catch(e){status.textContent=e.message;}finally{busy=false;coach.disabled=false;}
    };


    const paper=add('button','간호학 논문 문장 학습',panel);
    paper.onclick=async()=>{
      if(busy||!input.value.trim())return;
      busy=true;paper.disabled=true;status.textContent='논문 문장 분석 중';
      try{const answer=input.value.trim();const reply=await requestV5('다음 간호학 영어 문장을 한국어로 설명하세요. 번역, 문장 구조, 핵심 어휘, 학술 표현, 이해 확인 문제를 제공하세요. 제공되지 않은 연구 결과나 인용은 만들지 마세요. '+answer);output.textContent=reply;storeV5({type:'paper',answer,reply,at:new Date().toISOString()});status.textContent='기기 저장 완료';}catch(e){status.textContent=e.message;}finally{busy=false;paper.disabled=false;}
    };
    let deadline=0;
    const clock=add('p','회화 연습 타이머: 30:00',panel);
    const timer=add('button','30분 회화 시작',panel);
    let ticker=null;
    timer.onclick=()=>{
      if(ticker){clearInterval(ticker);ticker=null;deadline=0;timer.textContent='30분 회화 시작';clock.textContent='회화 연습 종료';return;}
      deadline=Date.now()+30*60*1000;timer.textContent='회화 종료';
      const tick=()=>{
        if(!clock.isConnected){clearInterval(ticker);ticker=null;return;}
        const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
        clock.textContent='회화 남은 시간: '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
        if(!left){clearInterval(ticker);ticker=null;timer.textContent='30분 회화 시작';clock.textContent='30분 연습 완료';}
      };
      ticker=setInterval(tick,1000);tick();
    };

    add('p', '하루 AI 요청 제한 목표: 50회 (서버 제한은 별도 확인 필요)');
    add('small', '실제 근로자의 개인정보는 입력하지 마세요.');
  }

  const menu = add('button', 'AI 선생님', nav);
  menu.onclick = openAI;
})();
