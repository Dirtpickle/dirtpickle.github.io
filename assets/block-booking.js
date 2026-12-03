// Pictures attached to a form: collect several, preview, remove, and shrink them before sending.
// Re-drawing on a canvas also drops the camera's hidden data (such as location).
(function () {
  var MAX_SIDE = 2000;
  var QUALITY = 0.85;

  function readDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result)); };
      reader.onerror = function () { reject(new Error('Could not read the file.')); };
      reader.readAsDataURL(blob);
    });
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      image.src = url;
    });
  }

  function shrink(image) {
    var scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    var context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', QUALITY);
  }

  function toPayload(name, dataUrl) {
    var data = dataUrl.slice(dataUrl.indexOf(',') + 1);
    return { name: name, data: data, bytes: Math.floor(data.length * 3 / 4) };
  }

  // A picture this browser cannot open (some iPhone formats) is sent as it is, if it is small enough.
  function prepareOne(file, limits) {
    return loadImage(file)
      .then(function (image) { return toPayload(file.name, shrink(image)); })
      .catch(function () {
        if (file.size > limits.maxFileBytes) throw new Error(file.name + ' could not be resized and is too large.');
        return readDataUrl(file).then(function (url) { return toPayload(file.name, url); });
      });
  }

  function prepare(files, limits) {
    return Promise.all(files.map(function (file) { return prepareOne(file, limits); })).then(function (list) {
      var total = list.reduce(function (sum, item) { return sum + item.bytes; }, 0);
      var tooBig = list.some(function (item) { return item.bytes > limits.maxFileBytes; });
      if (tooBig || total > limits.maxTotalBytes) throw new Error('Those pictures are too large. Please remove one and try again.');
      return list.map(function (item) { return { name: item.name, data: item.data }; });
    });
  }

  function previewRow(file, onRemove) {
    var row = document.createElement('li');
    var image = document.createElement('img');
    image.src = URL.createObjectURL(file);
    image.alt = '';
    var name = document.createElement('span');
    name.textContent = file.name;
    var remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.addEventListener('click', onRemove);
    row.append(image, name, remove);
    return row;
  }

  // Each new choice is added to the list (phones replace the input's own selection every time).
  function createPicker(input, list, limits, report) {
    var files = [];
    function draw() {
      list.textContent = '';
      files.forEach(function (file, index) {
        list.appendChild(previewRow(file, function () { files.splice(index, 1); draw(); }));
      });
    }
    input.addEventListener('change', function () {
      var chosen = Array.prototype.filter.call(input.files, function (file) {
        return /^image\//.test(file.type) || /\.(heic|heif)$/i.test(file.name);
      });
      var room = limits.maxFiles - files.length;
      report(chosen.length > room ? 'You can attach up to ' + limits.maxFiles + ' pictures.' : '');
      files = files.concat(chosen.slice(0, room));
      input.value = '';
      draw();
    });
    return {
      prepare: function () { return prepare(files, limits); },
      clear: function () { files = []; draw(); }
    };
  }

  window.FormImages = { createPicker: createPicker };
})();
// Sends a site form without leaving the page. Each delivery method is one entry in DELIVERY.
(function () {
  function newId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }

  // Errors carrying a message meant for the visitor are marked "shown".
  function visitorError(message) {
    var error = new Error(message);
    error.shown = true;
    return error;
  }

  var DELIVERY = {
    formspree: function (send) {
      return fetch(send.form.action, { method: 'POST', body: new FormData(send.form), headers: { Accept: 'application/json' } })
        .then(function (response) { if (!response.ok) throw new Error('Request failed'); });
    },
    relay: function (send) {
      var fields = Object.fromEntries(new FormData(send.form).entries());
      return send.picker.prepare()
        .catch(function (error) { throw visitorError(error.message); })
        .then(function (files) {
          var body = { form: send.form.dataset.form, fields: fields, files: files, requestId: send.requestId, elapsedMs: Date.now() - send.openedAt };
          // Plain text keeps this a "simple" request, which Google Apps Script accepts from other sites.
          return fetch(send.form.action, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
        })
        .then(function (response) { return response.json(); })
        .then(function (reply) { if (!reply.ok) throw visitorError(reply.message || send.failed); });
    }
  };

  function statusShower(element) {
    return function (message, isError) {
      if (!element) return;
      element.textContent = message;
      element.classList.toggle('is-error', Boolean(isError));
      element.hidden = !message;
    };
  }

  function createPicker(form, report) {
    var input = document.getElementById(form.dataset.form + '-files');
    if (!input) return null;
    return window.FormImages.createPicker(input, document.getElementById(form.dataset.form + '-file-list'), {
      maxFiles: Number(form.dataset.maxFiles),
      maxFileBytes: Number(form.dataset.maxFileBytes),
      maxTotalBytes: Number(form.dataset.maxTotalBytes)
    }, function (message) { report(message, true); });
  }

  function setSending(form, sending) {
    var button = form.querySelector('.submit-btn');
    if (!button) return;
    button.disabled = sending;
    button.classList.toggle('is-loading', sending);
  }

  // options: { formId, statusId, sent, failed }. Returns the form, or null when absent or already connected.
  function connect(options) {
    var form = document.getElementById(options.formId);
    // A page may include a form script twice (page template and contact block): bind once.
    if (!form || form.getAttribute('data-bound')) return null;
    form.setAttribute('data-bound', '1');
    var show = statusShower(document.getElementById(options.statusId));
    var send = { form: form, failed: options.failed, openedAt: Date.now(), requestId: newId() };
    send.picker = createPicker(form, show);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      show('', false);
      setSending(form, true);
      DELIVERY[form.dataset.delivery](send)
        .then(function () {
          form.reset();
          if (send.picker) send.picker.clear();
          send.requestId = newId();
          show(options.sent, false);
        })
        .catch(function (error) { show(error.shown ? error.message : options.failed, true); })
        .then(function () { setSending(form, false); });
    });
    return form;
  }

  window.SiteForms = { connect: connect };
})();
// The appointment form on the tattoo page; sending is handled by forms/form-sender.js.
(function () {
  var form = window.SiteForms.connect({
    formId: 'booking-form',
    statusId: 'booking-status',
    sent: 'Thank you! Your request was sent. I will reply by email to confirm a time.',
    failed: 'Sorry, your request did not go through. Please try again, or message me on Instagram.'
  });
  if (!form) return;
  var now = new Date();
  form.querySelector('input[type="date"]').min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
})();
