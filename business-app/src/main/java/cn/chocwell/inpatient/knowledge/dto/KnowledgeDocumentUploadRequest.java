package cn.chocwell.inpatient.knowledge.dto;

import lombok.Data;

import java.util.List;

/**
 * 文档"占位"上传请求（B4 阶段不接 MinIO；只记录文件元数据 + 标记 processing → done 状态）。
 * B6 / B8 接入实际 MinIO 上传 + 解析队列。
 */
@Data
public class KnowledgeDocumentUploadRequest {
    private String filename;
    private Long size;
    private String type;          // pdf / docx / txt / md / html
    private String fileUrl;       // MinIO 占位
    private List<String> tags;
}
