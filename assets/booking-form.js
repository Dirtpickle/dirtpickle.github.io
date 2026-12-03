// Sends the appointment request without leaving the page. Each delivery method is one entry in DELIVERY.
(function () {
  var form = document.getElementById('booking-form');
  if (!form) return;

  var SENT = 'Thank you! Your request was sent. I will reply by email to confirm a time.';
  var FAILED = 'Sorry, your request did not go through. Please try again, or message me on Instagram.';

  var button = form.querySelector('.submit-btn');
  var status = document.getElementById('booking-status');
  var fileInput = document.getElementById('booking-files');
  var openedAt = Date.now();
  var requestId = newId();

  function newId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  function show(message, isError) {
    status.textContent = message;
    status.classList.toggle('is-error', Boolean(isError));
    status.hidden = !message;
  }

  var picker = fileInput && window.BookingImages.createPicker(fileInput, document.getElementById('booking-file-list'), {
    maxFiles: Number(form.dataset.maxFiles),
    maxFileBytes: Number(form.dataset.maxFileBytes),
    maxTotalBytes: Number(form.dataset.maxTotalBytes)
  }, function (message) { show(message, true); });

  // Errors carrying a message meant for the visitor are marked "shown".
  function visitorError(message) {
    var error = new Error(message);
    error.shown = true;
    return error;
  }

  var DELIVERY = {
    formspree: function () {
      return fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } })
        .then(function (response) { if (!response.ok) throw new Error('Request failed'); });
    },
    relay: function () {
      var fields = Object.fromEntries(new FormData(form).entries());
      return picker.prepare()
        .catch(function (error) { throw visitorError(error.message); })
        .then(function (files) {
          var body = { fields: fields, files: files, requestId: requestId, elapsedMs: Date.now() - openedAt };
          // Plain text keeps this a "simple" request, which Google Apps Script accepts from other sites.
          return fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
        })
        .then(function (response) { return response.json(); })
        .then(function (reply) { if (!reply.ok) throw visitorError(reply.message || FAILED); });
    }
  };

  function setSending(sending) {
    button.disabled = sending;
    button.classList.toggle('is-loading', sending);
  }

  function today() {
    var now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }

  form.querySelector('input[type="date"]').min = today();

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    show('', false);
    setSending(true);
    DELIVERY[form.dataset.delivery]()
      .then(function () {
        form.reset();
        if (picker) picker.clear();
        requestId = newId();
        show(SENT, false);
      })
      .catch(function (error) { show(error.shown ? error.message : FAILED, true); })
      .then(function () { setSending(false); });
  });
})();
