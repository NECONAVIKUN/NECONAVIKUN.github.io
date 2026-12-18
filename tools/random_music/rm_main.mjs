
"use strict";

var btnGen = document.getElementById("btn_gen");
var btnPlay = document.getElementById("btn_play");
var btnExport = document.getElementById("btn_export");
var inputCount = document.getElementById("note_count");
var statusText = document.getElementById("status_text");


var musicalNotes = [
  // C3～B3
  130.81, 138.59, 146.83, 155.56,
  164.81, 174.61, 185.00, 196.00,
  207.65, 220.00, 233.08, 246.94,

  // C4～B4
  261.63, 277.18, 293.66, 311.13,
  329.63, 349.23, 369.99, 392.00,
  415.30, 440.00, 466.16, 493.88,

  // C5～B5
  523.25, 554.37, 587.33, 622.25,
  659.25, 698.46, 739.99, 783.99,
  830.61, 880.00, 932.33, 987.77
];



var noteLengths = [
  // 通常の音符
  0.125,
  0.25,
  0.5,
  1.0,
  2.0,

  // 付点音符
  0.375,
  0.75,
  1.5,

  // 3連符
  0.5 / 3,
  1.0 / 3,
  2.0 / 3
];


var generatedMusic = [];
var totalDuration = 0;
var currentAudioCtx = null;

// 音楽生成
btnGen.addEventListener("click", function() {
  generatedMusic = [];
  totalDuration = 0;

  var count = Number(inputCount.value) || 20;

  // 音符数を制限
  count = Math.max(1, Math.min(1000, Math.floor(count)));

  for (var i = 0; i < count; i++) {
    var freq = musicalNotes[
      Math.floor(Math.random() * musicalNotes.length)
    ];

    var len = noteLengths[
      Math.floor(Math.random() * noteLengths.length)
    ];

    generatedMusic.push({
      frequency: freq,
      duration: len
    });

    totalDuration += len;
  }

  btnPlay.disabled = false;
  btnExport.disabled = false;

  statusText.textContent =
    count + "個の音符を生成しました。";
});

// オーディオグラフ構築
function setupAudioGraph(ctx) {
  var time = ctx.currentTime;

  generatedMusic.forEach(function(note) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();

    osc.type = "square";
    osc.frequency.value = note.frequency;

    var duration = note.duration;
    var fadeTime = Math.min(0.02, duration / 4);

    gain.gain.setValueAtTime(0, time);

    gain.gain.linearRampToValueAtTime(
      0.15,
      time + fadeTime
    );

    gain.gain.setValueAtTime(
      0.15,
      time + duration - fadeTime
    );

    gain.gain.linearRampToValueAtTime(
      0,
      time + duration
    );

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(time);
    osc.stop(time + duration);

    time += duration;
  });
}

// 再生
btnPlay.addEventListener("click", async function() {
  if (generatedMusic.length === 0) return;

  if (currentAudioCtx) {
    await currentAudioCtx.close();
  }

  currentAudioCtx = new (
    window.AudioContext ||
    window.webkitAudioContext
  )();

  await currentAudioCtx.resume();

  setupAudioGraph(currentAudioCtx);

  statusText.textContent = "再生中...";
});

// WAV書き出し
btnExport.addEventListener("click", async function() {
  if (generatedMusic.length === 0) return;

  btnExport.disabled = true;

  try {
    var sampleRate = 44100;

    var offlineCtx = new OfflineAudioContext(
      1,
      Math.ceil(sampleRate * totalDuration),
      sampleRate
    );

    setupAudioGraph(offlineCtx);

    var renderedBuffer = await offlineCtx.startRendering();

    var channelData = renderedBuffer.getChannelData(0);

    var wavBuffer = createWavFile(
      channelData,
      sampleRate
    );

    var blob = new Blob(
      [wavBuffer],
      { type: "audio/wav" }
    );

    var url = URL.createObjectURL(blob);

    var a = document.createElement("a");

    a.href = url;
    a.download = "chaos_music.wav";

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(function() {
      URL.revokeObjectURL(url);
    }, 1000);

    statusText.textContent = "WAVを書き出しました。";

  } catch (error) {
    console.error(error);
    statusText.textContent = "書き出しに失敗しました。";

  } finally {
    btnExport.disabled = false;
  }
});

// WAVファイル生成
function createWavFile(samples, sampleRate) {
  var buffer = new ArrayBuffer(
    44 + samples.length * 2
  );

  var view = new DataView(buffer);

  // RIFFヘッダー
  view.setUint32(0, 0x52494646, false);
  view.setUint32(4, 36 + samples.length * 2, true);
  view.setUint32(8, 0x57415645, false);

  // fmtチャンク
  view.setUint32(12, 0x666d7420, false);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  // dataチャンク
  view.setUint32(36, 0x64617461, false);
  view.setUint32(40, samples.length * 2, true);

  // PCMデータ
  var offset = 44;

  for (var i = 0; i < samples.length; i++) {
    var s = Math.max(-1, Math.min(1, samples[i]));

    view.setInt16(
      offset,
      s < 0
        ? s * 0x8000
        : s * 0x7FFF,
      true
    );

    offset += 2;
  }

  return buffer;
}
