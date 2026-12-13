class TaskModel {
  final int id;
  final String judul;
  final String platform;
  final String prioritas;
  final String status;
  final String deadline;
  final String catatan;

  TaskModel({
    required this.id,
    required this.judul,
    required this.platform,
    required this.prioritas,
    required this.status,
    required this.deadline,
    required this.catatan,
  });

  factory TaskModel.fromJson(Map<String, dynamic> json) {
    return TaskModel(
      id: json['id'] ?? 0,
      judul: json['judul'] ?? '',
      platform: json['platform'] ?? 'Mobile',
      prioritas: json['prioritas'] ?? 'Sedang',
      status: json['status'] ?? 'Belum Mulai',
      deadline: json['deadline'] ?? '',
      catatan: json['catatan'] ?? '',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'judul': judul,
      'platform': platform,
      'prioritas': prioritas,
      'status': status,
      'deadline': deadline,
      'catatan': catatan,
    };
  }
}
