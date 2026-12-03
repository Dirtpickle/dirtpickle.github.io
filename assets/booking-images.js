// Reference pictures on the booking form: collect several, preview, remove, and shrink them before sending.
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

  window.BookingImages = { createPicker: createPicker };
})();
