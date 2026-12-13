import 'dart:convert';
import 'package:http/http.dart' as http;

class MataKuliahModel {
  final int id;
  final String kode;
  final String nama;
  final int sks;
  final String dosen;
  final String jadwal;
  final String statusKrs;
  final int nilaiAngka;
  final String nilaiHuruf;
  final double bobot;

  MataKuliahModel({
    required this.id,
    required this.kode,
    required this.nama,
    required this.sks,
    required this.dosen,
    required this.jadwal,
    required this.statusKrs,
    required this.nilaiAngka,
    required this.nilaiHuruf,
    required this.bobot,
  });

  factory MataKuliahModel.fromJson(Map<String, dynamic> json) {
    return MataKuliahModel(
      id: json['id'] ?? 0,
      kode: json['kode'] ?? '',
      nama: json['nama'] ?? '',
      sks: (json['sks'] ?? 3) as int,
      dosen: json['dosen'] ?? '',
      jadwal: json['jadwal'] ?? '',
      statusKrs: json['status_krs'] ?? 'Menunggu ACC',
      nilaiAngka: (json['nilai_angka'] ?? 0) as int,
      nilaiHuruf: json['nilai_huruf'] ?? '-',
      bobot: (json['bobot'] ?? 0).toDouble(),
    );
  }
}

class SiaSummary {
  final String nama;
  final String nim;
  final String prodi;
  final double ipk;
  final int totalSks;
  final int disetujui;
  final List<MataKuliahModel> mataKuliah;

  SiaSummary({
    required this.nama,
    required this.nim,
    required this.prodi,
    required this.ipk,
    required this.totalSks,
    required this.disetujui,
    required this.mataKuliah,
  });
}

/// Klien REST API SIA Mahasiswa UMC (sinkron dengan Web & Desktop BAAK)
class SiaApiService {
  static const String baseUrl = 'https://pbp.adinnugraha.site/api/sia';

  Future<SiaSummary> fetchSia() async {
    final resp = await http.get(Uri.parse(baseUrl)).timeout(const Duration(seconds: 5));
    if (resp.statusCode != 200) {
      throw Exception('Gagal mengambil data SIA (HTTP ${resp.statusCode})');
    }
    final Map<String, dynamic> body = jsonDecode(resp.body);
    final mhs = body['mahasiswa'] ?? {};
    final ring = body['ringkasan'] ?? {};
    final List<dynamic> list = body['mata_kuliah'] ?? [];

    return SiaSummary(
      nama: mhs['nama'] ?? 'Adin Nugraha',
      nim: mhs['nim'] ?? '230511007',
      prodi: mhs['prodi'] ?? 'S1 Teknik Informatika',
      ipk: (ring['ipk'] ?? 0).toDouble(),
      totalSks: (ring['total_sks'] ?? 0) as int,
      disetujui: (ring['disetujui'] ?? 0) as int,
      mataKuliah: list.map((e) => MataKuliahModel.fromJson(e)).toList(),
    );
  }
}
