package cn.chocwell.inpatient.settings.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

@Mapper
public interface SysDictMapper {

    @Select("<script>" +
            "SELECT * FROM sys_observation_code_dict " +
            "<where>" +
            "  <if test='category != null and category != \"\"'> AND category = #{category} </if>" +
            "</where>" +
            " ORDER BY code LIMIT #{lim}" +
            "</script>")
    List<Map<String, Object>> observationCodes(@Param("category") String category, @Param("lim") int lim);

    @Select("<script>" +
            "SELECT * FROM sys_atc_dict " +
            "<where>" +
            "  <if test='abOnly'> AND is_antibiotic = true </if>" +
            "</where>" +
            " ORDER BY atc_code LIMIT #{lim}" +
            "</script>")
    List<Map<String, Object>> atc(@Param("abOnly") boolean abOnly, @Param("lim") int lim);
}
