// One isolated instance per video. The instance owns all allocations until JS
// drops it.
#define MINIH264_IMPLEMENTATION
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
#define MAX_FILE (4 * 1024 * 1024)

static int write_bytes(int64_t offset, const void *data, size_t size,
                       void *unused) {
  if (offset < 0 || offset > MAX_FILE || size > MAX_FILE - offset)
    return 1;
  memcpy(file + offset, data, size);
  if (offset + size > file_size)
    file_size = offset + size;
  return 0;
}

unsigned char *begin(int w, int h) {
  if (w <= 0 || h <= 0 || (w | h) % 2 || w > 768 || h > 2400)
    return NULL;
  width = w;
  height = h;
  H264E_create_param_t params = {
      .width = w, .height = h, .const_input_flag = 1};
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

int encode(int fps) {
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      int i = y * width + x;
      unsigned char *p = rgba + 4 * i;
      int r = p[0], g = p[1], b = p[2];
      frame.yuv[0][i] = 16 + ((66 * r + 129 * g + 25 * b + 128) >> 8);
      if ((x | y) % 2 == 0) {
        int k = (y / 2) * (width / 2) + x / 2;
        frame.yuv[1][k] = 128 + ((-38 * r - 74 * g + 112 * b + 128) >> 8);
        frame.yuv[2][k] = 128 + ((112 * r - 94 * g - 18 * b + 128) >> 8);
      }
    }
  H264E_run_param_t run = {
      .encode_speed = H264E_SPEED_FASTEST, .qp_min = 24, .qp_max = 24};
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
