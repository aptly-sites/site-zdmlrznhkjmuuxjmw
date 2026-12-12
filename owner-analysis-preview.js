(() => {
  function init() {
    const form = document.querySelector('form[data-owner-analysis]');
    if (!form || form.dataset.analysisReady) return;
    form.dataset.analysisReady = 'yes';
    const first=form.querySelector('[data-analysis-first]'), more=form.querySelector('[data-analysis-more]');
    const email=form.elements.email, phone=form.elements.phone, status=form.querySelector('[role="status"]');
    const emailPattern=/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/, phonePattern=/^\+?[\d\s().-]{7,40}$/;
    function checkContact() {
      const mail=email.value.trim(), number=phone.value.trim();
      const validPhone=phonePattern.test(number)&&number.replace(/\D/g,'').length>=7;
      email.setCustomValidity(mail&&!emailPattern.test(mail)?'Enter a valid email address.':'');
      phone.setCustomValidity(number&&!validPhone?'Enter a valid phone number or leave it blank.':'');
      form.elements.smsConsent.disabled=!validPhone;
      if(!validPhone) form.elements.smsConsent.checked=false;
    }
    function step(two,focus=true,keepStatus=false) {
      first.hidden=two;more.hidden=!two;more.disabled=!two;
      if(!keepStatus) status.textContent='';
      checkContact();
      if(focus) (two?more.querySelector('legend'):form.elements.address).focus();
    }
    email.addEventListener('input',checkContact);
    phone.addEventListener('input',checkContact);
    function advance() {
      checkContact();
      for (const el of first.querySelectorAll('input')) if(!el.reportValidity()) return;
      step(true);
    }
    form.querySelector('[data-analysis-next]').addEventListener('click',advance);
    form.querySelector('[data-analysis-back]').addEventListener('click',()=>step(false));
    first.addEventListener('keydown',event=>{if(event.key==='Enter' && event.target.matches('input')){event.preventDefault();advance();}});
    form.addEventListener('reset',()=>setTimeout(()=>step(false,false,true),0));
    form.addEventListener('submit',event=>{
      event.preventDefault();
      status.textContent='Preview complete. No email, phone number, or property details were submitted.';
    });
    step(false,false);
  }
  init();
})();
