// ================================================================
// ОСНОВНАЯ ЛОГИКА ТЕСТА
// ================================================================

(function() {
  // ================================================================
  // 1. СОСТОЯНИЕ
  // ================================================================
  let currentTestId = null;
  let currentQuestions = [];
  let currentIndex = 0;
  let userAnswers = [];

  // DOM
  const mainPage = document.getElementById('mainPage');
  const testPanel = document.getElementById('testPanel');
  const resultPanel = document.getElementById('resultPanel');
  const testsGrid = document.getElementById('testsGrid');
  const testTitle = document.getElementById('testTitle');
  const qCounter = document.getElementById('qCounter');
  const qText = document.getElementById('qText');
  const optionsContainer = document.getElementById('optionsContainer');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const finishBtn = document.getElementById('finishBtn');
  const backBtn = document.getElementById('backBtn');
  const resultBackBtn = document.getElementById('resultBackBtn');
  const retryBtn = document.getElementById('retryBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const correctCountSpan = document.getElementById('correctCount');
  const wrongCountSpan = document.getElementById('wrongCount');
  const percentScoreSpan = document.getElementById('percentScore');
  const historyList = document.getElementById('historyList');
  const progressFill = document.getElementById('progressFill');
  const imageContainer = document.getElementById('imageContainer');
  const questionImg = document.getElementById('questionImg');

  // Модалка истории
  const historyModal = document.getElementById('historyModal');
  const historyModalBody = document.getElementById('historyModalBody');
  const historyMainBtn = document.getElementById('historyMainBtn');
  const clearAllHistoryBtn = document.getElementById('clearAllHistoryBtn');
  const historyModalClose = document.getElementById('historyModalClose');
  const historyModalCloseBtn = document.getElementById('historyModalCloseBtn');

  // ================================================================
  // 2. COOKIES
  // ================================================================
  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
    return match ? decodeURIComponent(match[2]) : null;
  }

  function setCookie(name, value, days = 365) {
    const expires = new Date(Date.now() + days * 86400000).toUTCString();
    document.cookie = name + '=' + encodeURIComponent(value) + '; expires=' + expires + '; path=/';
  }

  function deleteCookie(name) {
    document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  }

  function getHistory(testId) {
    const data = getCookie('quizHistory_' + testId);
    return data ? JSON.parse(data) : [];
  }

  function saveHistory(testId, history) {
    setCookie('quizHistory_' + testId, JSON.stringify(history));
  }

  function addHistoryEntry(testId, correct, total) {
    const history = getHistory(testId);
    const now = new Date();
    const dateStr = now.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    history.push({ date: dateStr, correct, total, percent: Math.round((correct / total) * 100) });
    if (history.length > 50) history.shift();
    saveHistory(testId, history);
  }

  function clearHistory(testId) {
    saveHistory(testId, []);
    renderHistory(testId);
  }

  function renderHistory(testId) {
    const history = getHistory(testId);
    if (history.length === 0) {
      historyList.innerHTML = '<div class="empty-history">Пока нет записей</div>';
      return;
    }
    historyList.innerHTML = history.slice().reverse().map(entry =>
      `<div class="history-item">
        <span>${entry.correct} / ${entry.total} (${entry.percent}%)</span>
        <span class="h-date">${entry.date}</span>
      </div>`
    ).join('');
  }

  // ================================================================
  // 3. ВСЯ ИСТОРИЯ (МОДАЛЬНОЕ ОКНО)
  // ================================================================
  function renderAllHistory() {
    let html = '';
    let hasAny = false;

    testTopics.forEach(topic => {
      const history = getHistory(topic.id);
      if (history.length > 0) {
        hasAny = true;
        html += `<div class="history-test-group">`;
        html += `<div class="history-test-title">${topic.icon} ${topic.title} <span class="badge-count">${history.length} попыток</span></div>`;
        html += `<div class="history-test-items">`;
        history.slice().reverse().forEach(entry => {
          html += `<div class="history-test-item">
            <span>${entry.correct} / ${entry.total} (${entry.percent}%)</span>
            <span class="h-date">${entry.date}</span>
          </div>`;
        });
        html += `</div></div>`;
      }
    });

    if (!hasAny) {
      html = `<div class="no-history-msg">📭 Вы ещё не проходили ни одного теста</div>`;
    }

    historyModalBody.innerHTML = html;
    historyModal.style.display = 'flex';
  }

  function closeHistoryModal() {
    historyModal.style.display = 'none';
  }

  // ================================================================
  // 4. ОЧИСТКА ВСЕЙ ИСТОРИИ
  // ================================================================
  function clearAllHistory() {
    if (confirm('🗑 Очистить всю историю прохождения всех тестов?')) {
      testTopics.forEach(topic => {
        saveHistory(topic.id, []);
      });
      if (historyModal.style.display === 'flex') {
        renderAllHistory();
      }
      if (currentTestId) {
        renderHistory(currentTestId);
      }
    }
  }

  // ================================================================
  // 5. ФУНКЦИЯ ПРОВЕРКИ ЕСТЬ ЛИ ПРОГРЕСС
  // ================================================================
  function hasProgress() {
    const hasAnswers = userAnswers.some(a => a !== null);
    const movedBeyondFirst = currentIndex > 0;
    return hasAnswers || movedBeyondFirst;
  }

  // ================================================================
  // 6. ГЛАВНАЯ
  // ================================================================
  function renderMainPage() {
    testsGrid.innerHTML = '';
    testTopics.forEach(topic => {
      const card = document.createElement('div');
      card.className = 'test-card';
      const qCount = topic.questions.length;
      const history = getHistory(topic.id);
      const attempts = history.length;
      card.innerHTML = `
        <div class="card-icon">${topic.icon}</div>
        <div class="card-title">${topic.title}</div>
        <div class="card-sub">${topic.subtitle}</div>
        <span class="card-badge">${qCount} вопросов</span>
        ${attempts > 0 ? `<span class="card-badge card-attempts">📊 ${attempts}</span>` : ''}
      `;
      card.addEventListener('click', () => startTest(topic.id, topic.questions, topic.title));
      testsGrid.appendChild(card);
    });
  }

  // ================================================================
  // 7. ЗАПУСК ТЕСТА
  // ================================================================
  function startTest(testId, questions, title) {
    currentTestId = testId;
    currentQuestions = questions;
    currentIndex = 0;
    userAnswers = new Array(questions.length).fill(null);

    const saved = getCookie('quizSession_' + testId);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data && data.answers && data.answers.length === questions.length) {
          userAnswers = data.answers;
          currentIndex = data.currentIndex || 0;
        }
      } catch(e) {}
    }

    testTitle.textContent = title;
    mainPage.style.display = 'none';
    testPanel.style.display = 'block';
    resultPanel.style.display = 'none';
    renderQuestion();
  }

  // ================================================================
  // 8. ОТОБРАЖЕНИЕ ВОПРОСА
  // ================================================================
  function renderQuestion() {
    const q = currentQuestions[currentIndex];
    qCounter.textContent = `${currentIndex+1} / ${currentQuestions.length}`;
    qText.textContent = q.q;

    if (q.image) {
      imageContainer.style.display = 'flex';
      questionImg.src = 'images/' + q.image;
      questionImg.alt = 'Иллюстрация';
    } else {
      imageContainer.style.display = 'none';
      questionImg.src = '';
    }

    const viewedCount = currentIndex + 1;
    const total = currentQuestions.length;
    progressFill.style.width = `${Math.min((viewedCount / total) * 100, 100)}%`;

    optionsContainer.innerHTML = '';
    const letters = ['а', 'б', 'в', 'г'];
    q.options.forEach((opt, i) => {
      const div = document.createElement('div');
      div.className = 'option-item';
      if (userAnswers[currentIndex] === i) div.classList.add('selected');
      div.innerHTML = `<span class="option-prefix">${letters[i]})</span> ${opt}`;
      div.dataset.idx = i;
      div.addEventListener('click', () => {
        optionsContainer.querySelectorAll('.option-item').forEach(el => el.classList.remove('selected'));
        div.classList.add('selected');
        userAnswers[currentIndex] = i;
        
        const answeredNow = userAnswers.filter(a => a !== null).length;
        if (answeredNow === currentQuestions.length) {
          finishBtn.style.display = 'inline-block';
        }
        saveSession();
      });
      optionsContainer.appendChild(div);
    });

    prevBtn.disabled = currentIndex === 0;
    const isLast = currentIndex === currentQuestions.length - 1;
    nextBtn.style.display = isLast ? 'none' : 'inline-block';
    finishBtn.style.display = isLast ? 'inline-block' : 'none';

    const allAnswered = userAnswers.every(a => a !== null);
    if (allAnswered && !isLast) {
      finishBtn.style.display = 'inline-block';
    }
  }

  // ================================================================
  // 9. НАВИГАЦИЯ
  // ================================================================
  function goTo(index) {
    if (index < 0 || index >= currentQuestions.length) return;
    currentIndex = index;
    renderQuestion();
    saveSession();
  }

  function nextQuestion() {
    if (currentIndex < currentQuestions.length - 1) goTo(currentIndex + 1);
  }

  function prevQuestion() {
    if (currentIndex > 0) goTo(currentIndex - 1);
  }

  // ================================================================
  // 10. СОХРАНЕНИЕ СЕССИИ
  // ================================================================
  function saveSession() {
    if (currentTestId) {
      setCookie('quizSession_' + currentTestId, JSON.stringify({ answers: userAnswers, currentIndex: currentIndex }));
    }
  }

  // ================================================================
  // 11. ЗАВЕРШЕНИЕ
  // ================================================================
  function finishQuiz() {
    let correct = 0;
    currentQuestions.forEach((q, i) => {
      if (userAnswers[i] === q.correct) correct++;
    });
    const total = currentQuestions.length;
    const wrong = total - correct;
    const percent = Math.round((correct / total) * 100);

    correctCountSpan.textContent = correct;
    wrongCountSpan.textContent = wrong;
    percentScoreSpan.textContent = percent + '%';

    addHistoryEntry(currentTestId, correct, total);
    renderHistory(currentTestId);

    deleteCookie('quizSession_' + currentTestId);

    testPanel.style.display = 'none';
    resultPanel.style.display = 'block';
  }

  // ================================================================
  // 12. ВОЗВРАТ НА ГЛАВНУЮ
  // ================================================================
  function goToMain() {
    if (hasProgress()) {
      if (confirm('Выйти на главную? Прогресс не сохранится.')) {
        doExitToMain();
      }
    } else {
      doExitToMain();
    }
  }

  function doExitToMain() {
    if (currentTestId) {
      deleteCookie('quizSession_' + currentTestId);
    }
    currentTestId = null;
    currentQuestions = [];
    currentIndex = 0;
    userAnswers = [];
    
    mainPage.style.display = 'block';
    testPanel.style.display = 'none';
    resultPanel.style.display = 'none';
    renderMainPage();
  }

  // ================================================================
  // 13. ПОВТОР
  // ================================================================
  function retryTest() {
    resultPanel.style.display = 'none';
    testPanel.style.display = 'block';
    userAnswers = new Array(currentQuestions.length).fill(null);
    currentIndex = 0;
    if (currentTestId) {
      deleteCookie('quizSession_' + currentTestId);
    }
    renderQuestion();
  }

  // ================================================================
  // 14. ИНИЦИАЛИЗАЦИЯ
  // ================================================================
  renderMainPage();

  // ================================================================
  // 15. СОБЫТИЯ
  // ================================================================
  prevBtn.addEventListener('click', prevQuestion);
  nextBtn.addEventListener('click', nextQuestion);
  finishBtn.addEventListener('click', finishQuiz);
  
  backBtn.addEventListener('click', goToMain);
  
  resultBackBtn.addEventListener('click', () => {
    mainPage.style.display = 'block';
    resultPanel.style.display = 'none';
    renderMainPage();
  });
  
  retryBtn.addEventListener('click', retryTest);

  clearHistoryBtn.addEventListener('click', () => {
    if (confirm('Очистить всю историю для этого теста?')) {
      clearHistory(currentTestId);
    }
  });

  historyMainBtn.addEventListener('click', renderAllHistory);
  historyModalClose.addEventListener('click', closeHistoryModal);
  historyModalCloseBtn.addEventListener('click', closeHistoryModal);
  historyModal.addEventListener('click', (e) => {
    if (e.target === historyModal) closeHistoryModal();
  });

  clearAllHistoryBtn.addEventListener('click', clearAllHistory);

  // клавиши
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (historyModal.style.display === 'flex') {
        closeHistoryModal();
      }
      if (resultPanel.style.display === 'block') {
        mainPage.style.display = 'block';
        resultPanel.style.display = 'none';
        renderMainPage();
      }
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      if (testPanel.style.display === 'block') {
        e.preventDefault();
        if (nextBtn.style.display !== 'none') nextQuestion();
        else finishQuiz();
      }
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      if (testPanel.style.display === 'block') {
        e.preventDefault();
        prevQuestion();
      }
    }
  });

  // Автосохранение
  setInterval(saveSession, 3000);
})();