// One isolated instance per video. The instance owns all allocations until JS
// drops it.
#define MINIH264_IMPLEMENTATION
// Leave the encoder's tuning tables writable.
#define ADJUSTABLE static
#define H264E_SVC_API 0
#include "minih264e.h"
#include "minimp4.h"

static H264E_persist_t *encoder;
static H264E_scratch_t *scratch;
static MP4E_mux_t *mux;
static mp4_h26x_writer_t writer;
static H264E_io_yuv_t frame;
static unsigned char *rgba, *file;
static int width, height, file_size;
#define MAX_FILE (16 * 1024 * 1024)

static int write_bytes(int64_t offset, const void *data, size_t size,
                       void *unused) {
  if (offset < 0 || offset > MAX_FILE || size > MAX_FILE - offset)
    return 1;
  memcpy(file + offset, data, size);
  if (offset + size > file_size)
    file_size = offset + size;
  return 0;
}

// gop is the key frame period in frames. skip is the largest error, summed
// over an 8x8 block, that the encoder may leave uncorrected. Its default of
// about 45 leaves a faint trail behind each moving marker on a flat background.
unsigned char *begin(int w, int h, int gop, int skip) {
  if (w <= 0 || h <= 0 || (w | h) % 2 || w > 768 || h > 2400 || gop < 0 ||
      skip < 1)
    return NULL;
  for (int i = 0; i < 52; i++) {
    g_skip_thr_inter[i] = skip;
    // Round inter residuals to nearest instead of toward zero, so the
    // correction behind a marker lands on the background color.
    g_rnd_inter[i] = 0x7fff;
  }
  width = w;
  height = h;
  H264E_create_param_t params = {
      .width = w, .height = h, .gop = gop, .const_input_flag = 1};
  int persistent_size, scratch_size;
  if (H264E_sizeof(&params, &persistent_size, &scratch_size))
    return NULL;
  encoder = malloc(persistent_size);
  scratch = malloc(scratch_size);
  rgba = malloc(w * h * 4);
  file = malloc(MAX_FILE);
  frame.yuv[0] = malloc(w * h * 3 / 2);
  if (!encoder || !scratch || !rgba || !file || !frame.yuv[0])
    return NULL;
  frame.yuv[1] = frame.yuv[0] + w * h;
  frame.yuv[2] = frame.yuv[1] + w * h / 4;
  frame.stride[0] = w;
  frame.stride[1] = frame.stride[2] = w / 2;
  mux = MP4E_open(0, 0, NULL, write_bytes);
  if (!mux || H264E_init(encoder, &params) ||
      mp4_h26x_write_init(&writer, mux, w, h, 0))
    return NULL;
  return rgba;
}

static int clamp(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }

// qp runs from 10 (best) to 51. speed runs from 0 (every coding tool) to 10.
int encode(int fps, int qp, int speed) {
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      unsigned char *p = rgba + 4 * (y * width + x);
      frame.yuv[0][y * width + x] =
          16 + ((66 * p[0] + 129 * p[1] + 25 * p[2] + 128) >> 8);
    }
  // Each chroma sample is the mean of its four pixels, so marker edges stay
  // smooth instead of taking the color of one corner.
  for (int y = 0; y < height; y += 2)
    for (int x = 0; x < width; x += 2) {
      unsigned char *a = rgba + 4 * (y * width + x), *b = a + 4 * width;
      int r = a[0] + a[4] + b[0] + b[4], g = a[1] + a[5] + b[1] + b[5],
          bl = a[2] + a[6] + b[2] + b[6];
      int k = (y / 2) * (width / 2) + x / 2;
      frame.yuv[1][k] = 128 + ((-38 * r - 74 * g + 112 * bl + 512) >> 10);
      frame.yuv[2][k] = 128 + ((112 * r - 94 * g - 18 * bl + 512) >> 10);
    }
  qp = clamp(qp, 10, 51);
  H264E_run_param_t run = {
      .encode_speed = clamp(speed, 0, 10), .qp_min = qp, .qp_max = qp};
  unsigned char *data;
  int size;
  if (H264E_encode(encoder, scratch, &run, &frame, &data, &size))
    return 1;
  return mp4_h26x_write_nal(&writer, data, size, 90000 / fps);
}
int finish(void) {
  mp4_h26x_write_close(&writer);
  return MP4E_close(mux) ? 0 : file_size;
}
unsigned char *output(void) { return file; }
