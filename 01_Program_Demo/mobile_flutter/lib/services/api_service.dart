import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/task_model.dart';

/// Service REST API untuk komunikasi Flutter <-> Backend Node.js (CampusTask)
class ApiService {
  /// Gunakan localhost untuk Web/Desktop, atau 10.0.2.2 untuk Android Emulator
  static String get baseUrl {
    if (kIsWeb) return 'http://localhost:3000/api/tasks';
    return 'http://10.0.2.2:3000/api/tasks';
  }

  Future<List<TaskModel>> fetchTasks() async {
    final response = await http
        .get(Uri.parse(baseUrl))
        .timeout(const Duration(seconds: 4));
    if (response.statusCode == 200) {
      final Map<String, dynamic> body = jsonDecode(response.body);
      final List<dynamic> items = body['data'] ?? [];
      return items.map((item) => TaskModel.fromJson(item)).toList();
    }
    throw Exception('Gagal mengambil data tugas (HTTP ${response.statusCode})');
  }

  Future<TaskModel> createTask(TaskModel task) async {
    final response = await http.post(
      Uri.parse(baseUrl),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(task.toJson()),
    );
    if (response.statusCode == 201) {
      final Map<String, dynamic> body = jsonDecode(response.body);
      return TaskModel.fromJson(body['data']);
    }
    throw Exception('Gagal menambahkan tugas');
  }

  Future<void> updateStatus(int id, String newStatus) async {
    final response = await http.put(
      Uri.parse('$baseUrl/$id'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'status': newStatus}),
    );
    if (response.statusCode != 200) {
      throw Exception('Gagal memperbarui status tugas');
    }
  }

  Future<void> deleteTask(int id) async {
    final response = await http.delete(Uri.parse('$baseUrl/$id'));
    if (response.statusCode != 200) {
      throw Exception('Gagal menghapus tugas');
    }
  }
}
