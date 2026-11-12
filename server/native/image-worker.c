#define _POSIX_C_SOURCE 200809L
#include <MagickWand/MagickWand.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <fcntl.h>
#include <unistd.h>
#include <errno.h>

#define TARGET_BYTES (300U * 1024U)
#define MAX_PIXELS 40000000UL

static int write_blob(const char *filename, const unsigned char *data, size_t length) {
  int fd = open(filename, O_WRONLY | O_CREAT | O_EXCL, 0664);
  if (fd < 0) return 0;
  size_t offset = 0;
  while (offset < length) {
    ssize_t count = write(fd, data + offset, length - offset);
    if (count < 0 && errno == EINTR) continue;
    if (count <= 0) { close(fd); unlink(filename); return 0; }
    offset += (size_t) count;
  }
  if (close(fd) != 0) { unlink(filename); return 0; }
  return 1;
}

static const char *process(const char *kind, const char *input, const char *output) {
  const char *error = NULL;
  MagickWand *image = NewMagickWand();
  unsigned char *blob = NULL;
  size_t bytes = 0;
  // Ping rejects oversized/multi-frame images before allocating decoded pixels.
  if (!MagickPingImage(image, input)) { error = "READ"; goto done; }
  if (MagickGetNumberImages(image) != 1) { error = "STATIC"; goto done; }
  size_t width = MagickGetImageWidth(image), height = MagickGetImageHeight(image);
  if (!width || !height || width > MAX_PIXELS / height) { error = "SIZE"; goto done; }
  ClearMagickWand(image);
  // Decode the source exactly once. The same pixels serve any size correction.
  if (!MagickReadImage(image, input)) { error = "READ"; goto done; }
  if (MagickGetNumberImages(image) != 1) { error = "STATIC"; goto done; }
  if (!strcmp(kind, "webp")) {
    if (rename(input, output) != 0) error = "WRITE";
    goto done;
  }
  if (!MagickAutoOrientImage(image) || !MagickStripImage(image) ||
      !MagickSetImageFormat(image, "WEBP") ||
      !MagickSetImageCompressionQuality(image, 82) ||
      !MagickSetOption(image, "webp:target-size", "307200") ||
      !MagickSetOption(image, "webp:pass", "6")) { error = "ENCODE"; goto done; }
  blob = MagickGetImageBlob(image, &bytes);
  if (!blob || !bytes) { error = "ENCODE"; goto done; }
  if (bytes > TARGET_BYTES * 1.2) {
    const double scale = sqrt((double) TARGET_BYTES / bytes) * 0.95;
    width = (size_t) fmax(1, floor(MagickGetImageWidth(image) * scale));
    height = (size_t) fmax(1, floor(MagickGetImageHeight(image) * scale));
    blob = MagickRelinquishMemory(blob);
    if (!MagickResizeImage(image, width, height, LanczosFilter)) { error = "ENCODE"; goto done; }
    blob = MagickGetImageBlob(image, &bytes);
    if (!blob || !bytes) { error = "ENCODE"; goto done; }
  }
  if (!write_blob(output, blob, bytes)) error = "WRITE";
done:
  if (blob) MagickRelinquishMemory(blob);
  DestroyMagickWand(image);
  return error;
}

int main(void) {
  MagickWandGenesis();
  MagickSetResourceLimit(ThreadResource, 1);
  MagickSetResourceLimit(MemoryResource, 64UL * 1024UL * 1024UL);
  MagickSetResourceLimit(MapResource, 128UL * 1024UL * 1024UL);
  MagickSetResourceLimit(DiskResource, 0);
  char *line = NULL;
  size_t capacity = 0;
  while (getline(&line, &capacity, stdin) != -1) {
    char *save = NULL;
    char *id = strtok_r(line, "\t\r\n", &save);
    char *kind = strtok_r(NULL, "\t\r\n", &save);
    char *input = strtok_r(NULL, "\t\r\n", &save);
    char *output = strtok_r(NULL, "\t\r\n", &save);
    if (!id || !kind || !input || !output) break;
    const char *error = process(kind, input, output);
    printf("%s\t%s\n", id, error ? error : "OK");
    fflush(stdout);
  }
  free(line);
  MagickWandTerminus();
  return 0;
}
