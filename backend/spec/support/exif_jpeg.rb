# Builds a small JPEG with real EXIF data (date taken, GPS position, orientation),
# so photo specs can prove metadata is read and the location is stripped.
module ExifJpeg
  module_function

  def build(width: 40, height: 20, taken_at: "2026:10:31 18:45:00", orientation: 1, gps: true)
    jpeg = Vips::Image.black(width, height, bands: 3).write_to_buffer(".jpg", keep: :none)
    tiff = tiff_block(taken_at, orientation, gps)
    app1 = [ 0xFF, 0xE1 ].pack("C*") + [ tiff.bytesize + 8 ].pack("n") + "Exif\0\0".b + tiff
    jpeg.byteslice(0, 2) + app1 + jpeg.byteslice(2..)
  end

  def tiff_block(taken_at, orientation, gps)
    entry = ->(tag, type, count, value) { [ tag, type, count ].pack("vvV") + value }
    long = ->(n) { [ n ].pack("V") }
    rationals = ->(*pairs) { pairs.flatten.pack("V*") }

    exif_ifd = 8 + 2 + (12 * 3) + 4      # after IFD0 (orientation, Exif pointer, GPS pointer)
    date_at = exif_ifd + 2 + 12 + 4
    gps_ifd = date_at + 20
    lat_at = gps_ifd + 2 + (12 * 4) + 4
    lon_at = lat_at + 24

    ifd0 = [ 3 ].pack("v") +
      entry.(0x0112, 3, 1, [ orientation, 0 ].pack("vv")) +
      entry.(0x8769, 4, 1, long.(exif_ifd)) +
      entry.(0x8825, 4, 1, long.(gps ? gps_ifd : 0)) + long.(0)
    exif = [ 1 ].pack("v") + entry.(0x9003, 2, 20, long.(date_at)) + long.(0) + "#{taken_at}\0".b
    gps_block = [ 4 ].pack("v") +
      entry.(0x0001, 2, 2, "N\0\0\0".b) + entry.(0x0002, 5, 3, long.(lat_at)) +
      entry.(0x0003, 2, 2, "W\0\0\0".b) + entry.(0x0004, 5, 3, long.(lon_at)) + long.(0) +
      rationals.([ 40, 1 ], [ 25, 1 ], [ 0, 1 ]) + rationals.([ 3, 1 ], [ 42, 1 ], [ 0, 1 ])

    "II*\0".b + long.(8) + ifd0 + exif + gps_block
  end

  def upload(**options)
    file = Tempfile.new([ "upload", ".jpg" ], binmode: true)
    file.write(build(**options))
    file.rewind
    Rack::Test::UploadedFile.new(file.path, "image/jpeg", true, original_filename: "IMG_0001.jpg")
  end
end
