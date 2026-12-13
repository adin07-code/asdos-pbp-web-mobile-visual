import 'dart:convert';
import 'package:http/http.dart' as http;

class UserModel {
  final int id;
  final String username;
  final String role;
  final String nama;
  final String prodi;

  UserModel({
    required this.id,
    required this.username,
    required this.role,
    required this.nama,
    required this.prodi,
  });

  factory UserModel.fromJson(Map<String, dynamic> j) => UserModel(
        id: (j['id'] ?? 0) as int,
        username: j['username'] ?? '',
        role: j['role'] ?? 'mahasiswa',
        nama: j['nama'] ?? '',
        prodi: j['prodi'] ?? 'S1 Teknik Informatika',
      );
}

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

  factory MataKuliahModel.fromJson(Map<String, dynamic> j) => MataKuliahModel(
        id: (j['id'] ?? 0) as int,
        kode: j['kode'] ?? '',
        nama: j['nama'] ?? '',
        sks: (j['sks'] ?? 3) as int,
        dosen: j['dosen'] ?? '',
        jadwal: j['jadwal'] ?? '',
        statusKrs: j['status_krs'] ?? 'Menunggu Verifikasi',
        nilaiAngka: (j['nilai_angka'] ?? 0) as int,
        nilaiHuruf: j['nilai_huruf'] ?? '-',
        bobot: (j['bobot'] ?? 0).toDouble(),
      );
}

class SiaSummary {
  final double ipk;
  final int totalSks;
  final int disetujui;
  final List<MataKuliahModel> mataKuliah;

  SiaSummary({
    required this.ipk,
    required this.totalSks,
    required this.disetujui,
    required this.mataKuliah,
  });
}

/// Klien REST API SIA Mobile UMC (Login, Register, KRS/KHS)
class SiaApiService {
  static const String baseApi = 'https://pbp.adinnugraha.site/api';

  Future<UserModel> login(String username, String password) async {
    final resp = await http.post(
      Uri.parse('$baseApi/login'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'username': username, 'password': password}),
    );
    final body = jsonDecode(resp.body);
    if (resp.statusCode != 200) {
      throw Exception(body['error'] ?? 'Login gagal');
    }
    return UserModel.fromJson(body['user']);
  }

  Future<UserModel> register({
    required String username,
    required String password,
    required String nama,
    String role = 'mahasiswa',
    String prodi = 'S1 Teknik Informatika',
  }) async {
    final resp = await http.post(
      Uri.parse('$baseApi/register'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({
        'username': username,
        'password': password,
        'nama': nama,
        'role': role,
        'prodi': prodi,
      }),
    );
    final body = jsonDecode(resp.body);
    if (resp.statusCode != 201) {
      throw Exception(body['error'] ?? 'Registrasi gagal');
    }
    return UserModel.fromJson(body['user']);
  }

  Future<SiaSummary> fetchSia() async {
    final resp = await http.get(Uri.parse('$baseApi/sia')).timeout(const Duration(seconds: 5));
    if (resp.statusCode != 200) throw Exception('Gagal mengambil data SIA');
    final Map<String, dynamic> body = jsonDecode(resp.body);
    final ring = body['ringkasan'] ?? {};
    final List<dynamic> list = body['mata_kuliah'] ?? [];
    return SiaSummary(
      ipk: (ring['ipk'] ?? 0).toDouble(),
      totalSks: (ring['total_sks'] ?? 0) as int,
      disetujui: (ring['disetujui'] ?? 0) as int,
      mataKuliah: list.map((e) => MataKuliahModel.fromJson(e)).toList(),
    );
  }
}
